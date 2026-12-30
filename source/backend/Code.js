
/*
 * IRAN STEEL NEWS
 * Backend Version: 0.1
 * Database Initialization
 */

function setupDatabase() {

  const ss = SpreadsheetApp.getActiveSpreadsheet();

  if (!ss) {
    throw new Error("Spreadsheet not found.");
  }

  const schema = {

    NEWS: [
      "News_ID",
      "Channel_ID",
      "Message_ID",
      "Published_Date",
      "Received_Date",
      "Source",
      "Original_Text",
      "English_Title",
      "English_Text",
      "Chinese_Text",
      "Category",
      "Media_Type",
      "Media_ID",
      "Original_Link",
      "Status",
      "Updated_Date"
    ],

    SOURCES: [
      "Source_ID",
      "Source_Name",
      "Source_URL",
      "Source_Type",
      "Active"
    ],

    GLOSSARY: [
      "Persian",
      "English",
      "Chinese"
    ],

    SETTINGS: [
      "Key",
      "Value",
      "Description"
    ],

    LOGS: [
      "Timestamp",
      "Level",
      "Module",
      "Message"
    ]

  };

  Object.keys(schema).forEach(function(name) {

    let sheet = ss.getSheetByName(name);

    if (!sheet) {
      sheet = ss.insertSheet(name);
    }

    const headers = schema[name];

    if (sheet.getLastRow() === 0) {
      sheet.getRange(1, 1, 1, headers.length)
        .setValues([headers]);
    }

    sheet.getRange(1, 1, 1, headers.length)
      .setBackground("#17334D")
      .setFontColor("#FFFFFF")
      .setFontWeight("bold");

    sheet.setFrozenRows(1);
    sheet.autoResizeColumns(1, headers.length);

  });

  PropertiesService.getScriptProperties()
    .setProperty("SPREADSHEET_ID", ss.getId());

  Logger.log("Database initialized successfully.");

}

function testTelegramConnection() {

  const token = PropertiesService
    .getScriptProperties()
    .getProperty("TELEGRAM_BOT_TOKEN");

  if (!token) {
    throw new Error("Bot token not found.");
  }

  const url = "https://api.telegram.org/bot"
    + token + "/getMe";

  try {
    const response = UrlFetchApp.fetch(url, {
      muteHttpExceptions: true
    });

    const result = JSON.parse(
      response.getContentText()
    );

    if (result.ok) {

      Logger.log("Telegram connection successful.");
      Logger.log("Bot Name: " + result.result.first_name);
      Logger.log("Bot Username: @" + result.result.username);
      Logger.log("Bot ID: " + result.result.id);

    } else {

      Logger.log("Telegram API error: "
        + response.getResponseCode());

    }

  } catch (error) {

    Logger.log("Telegram connection failed.");

  }

}

function testReceiveNews() {

  const token = PropertiesService
    .getScriptProperties()
    .getProperty("TELEGRAM_BOT_TOKEN");

  if (!token) {
    throw new Error("Bot token not found.");
  }

  const url = "https://api.telegram.org/bot"
    + token + "/getUpdates";

  let response;

  try {
    response = UrlFetchApp.fetch(url, {
      method: "post",
      contentType: "application/json",
      payload: JSON.stringify({
        allowed_updates: ["channel_post"],
        limit: 100,
        timeout: 0
      }),
      muteHttpExceptions: true
    });
  } catch (error) {
    throw new Error("Telegram connection failed.");
  }

  const data = JSON.parse(
    response.getContentText()
  );

  if (!data.ok) {
    throw new Error(
      "Telegram API error: " + data.error_code
    );
  }

  Logger.log("Updates received: "
    + data.result.length);

  let count = 0;

  data.result.forEach(function(update) {

    if (update.channel_post) {

      const post = update.channel_post;

      count++;

      Logger.log("--------------------");

      Logger.log("Channel: " + post.chat.title);

      Logger.log("Channel ID: " + post.chat.id);

      Logger.log("Message ID: " + post.message_id);

      Logger.log("Date: "
        + new Date(post.date * 1000));

      Logger.log("Text: "
        + (post.text || post.caption || ""));

      Logger.log("Photo: "
        + (post.photo ? "YES" : "NO"));

      Logger.log("Document: "
        + (post.document ? "YES" : "NO"));

    }

  });

  Logger.log("Channel posts received: " + count);

}

/*
 * IRAN STEEL NEWS
 * Backend Version: 0.2
 * News Collection and Translation
 */

function processNews() {

  const lock = LockService.getScriptLock();

  if (!lock.tryLock(5000)) {
    Logger.log("Another process is running.");
    return;
  }

  try {

    const props = PropertiesService
      .getScriptProperties();

    const token = props.getProperty(
      "TELEGRAM_BOT_TOKEN"
    );

    const spreadsheetId = props.getProperty(
      "SPREADSHEET_ID"
    );

    const channelId = "-1005796944907";

    if (!token || !spreadsheetId) {
      throw new Error("Missing configuration.");
    }

    const ss = SpreadsheetApp.openById(
      spreadsheetId
    );

    const sheet = ss.getSheetByName("NEWS");

    const offset = Number(
      props.getProperty("TELEGRAM_OFFSET") || 0
    );

    const url = "https://api.telegram.org/bot"
      + token + "/getUpdates";

    let response;

    try {

      response = UrlFetchApp.fetch(url, {
        method: "post",
        contentType: "application/json",
        payload: JSON.stringify({
          offset: offset,
          allowed_updates: ["channel_post"],
          limit: 20,
          timeout: 0
        }),
        muteHttpExceptions: true
      });

    } catch (error) {

      throw new Error("Telegram connection failed.");

    }

    const data = JSON.parse(
      response.getContentText()
    );

    if (!data.ok) {
      throw new Error(
        "Telegram API error: " + data.error_code
      );
    }

    const lastRow = sheet.getLastRow();

    const existingIds = new Set(
      lastRow > 1
        ? sheet.getRange(2, 1, lastRow - 1, 1)
            .getDisplayValues().flat()
        : []
    );

    let added = 0;
    let duplicates = 0;

    for (const update of data.result) {

      const post = update.channel_post;

      if (post &&
          String(post.chat.id) === channelId) {

        const newsId = channelId + "_" +
          post.message_id;

        if (existingIds.has(newsId)) {

          duplicates++;

        } else {

          const originalText =
            post.text || post.caption || "";

          const englishText = translateSteelNews(
  originalText, "en"
);

const chineseText = translateSteelNews(
  originalText, "zh-CN"
);

          const englishTitle =
            englishText.split(/\r?\n/)[0]
              .substring(0, 120);

          let mediaType = "TEXT";
          let mediaId = "";

          if (post.photo) {

            mediaType = "PHOTO";

            mediaId = post.photo[
              post.photo.length - 1
            ].file_id;

          } else if (post.document) {

            mediaType = "DOCUMENT";
            mediaId = post.document.file_id;

          } else if (post.video) {

            mediaType = "VIDEO";
            mediaId = post.video.file_id;

          }

          let source = post.chat.title;

          const origin = post.forward_origin;

          if (origin && origin.chat) {
            source = origin.chat.title || source;
          }

          let originalLink = "";

          if (origin && origin.chat &&
              origin.chat.username &&
              origin.message_id) {

            originalLink = "https://t.me/"
              + origin.chat.username + "/"
              + origin.message_id;

          }
const classification =
  classifySteelNews(originalText);
          const status =
            originalText.includes("آزمایشی")
              ? "TEST"
              : "PENDING_REVIEW";

          function safeText(value) {
            return /^[=+\-@]/.test(value)
              ? "'" + value
              : value;
          }

          sheet.appendRow([

            newsId,
            channelId,
            post.message_id,
            new Date(post.date * 1000),
            new Date(),
            safeText(source),
            safeText(originalText),
            safeText(englishTitle),
            safeText(englishText),
            safeText(chineseText),
           classification.categories,
            mediaType,
            mediaId,
            originalLink,
            status,
            new Date(),
          classification.products
          ]);

          SpreadsheetApp.flush();

          existingIds.add(newsId);
          added++;

          Logger.log("News saved: " + newsId);

        }

      }

      props.setProperty(
        "TELEGRAM_OFFSET",
        String(update.update_id + 1)
      );

    }

    Logger.log("New articles: " + added);
    Logger.log("Duplicates: " + duplicates);
    Logger.log("News processing completed.");

  } finally {

    lock.releaseLock();

  }

}

/*
 * IRAN STEEL NEWS
 * Backend Version: 0.3
 * Automatic News Processing
 */

function enableAutomation() {

  const triggers = ScriptApp.getProjectTriggers();

  triggers.forEach(function(trigger) {

    if (trigger.getHandlerFunction() === "processNews") {
      ScriptApp.deleteTrigger(trigger);
    }

  });

  ScriptApp.newTrigger("processNews")
    .timeBased()
    .everyMinutes(5)
    .create();

  Logger.log("Automation enabled successfully.");
  Logger.log("News check interval: 5 minutes.");
  Logger.log("Cloud processing is active.");

}


function disableAutomation() {

  const triggers = ScriptApp.getProjectTriggers();

  triggers.forEach(function(trigger) {

    if (trigger.getHandlerFunction() === "processNews") {
      ScriptApp.deleteTrigger(trigger);
    }

  });

  Logger.log("Automation disabled.");

}

function setupSteelGlossary() {

  const props = PropertiesService
    .getScriptProperties();

  const ss = SpreadsheetApp.openById(
    props.getProperty("SPREADSHEET_ID")
  );

  const sheet = ss.getSheetByName("GLOSSARY");

  const glossary = [
    ["شمش فولادی", "Steel Billet", "钢坯"],
    ["تختال", "Slab", "板坯"],
    ["میلگرد آجدار", "Deformed Rebar", "带肋钢筋"],
    ["میلگرد", "Rebar", "钢筋"],
    ["ورق گرم", "Hot Rolled Coil (HRC)", "热轧卷板"],
    ["ورق سرد", "Cold Rolled Coil (CRC)", "冷轧卷板"],
    ["ورق گالوانیزه", "Galvanized Steel", "镀锌钢板"],
    ["آهن اسفنجی", "Direct Reduced Iron (DRI)", "直接还原铁"],
    ["آهن بریکت گرم", "Hot Briquetted Iron (HBI)", "热压块铁"],
    ["گندله سنگ آهن", "Iron Ore Pellets", "铁矿球团"],
    ["کنسانتره سنگ آهن", "Iron Ore Concentrate", "铁精矿"],
    ["سنگ آهن", "Iron Ore", "铁矿石"],
    ["بورس کالای ایران", "Iran Mercantile Exchange (IME)", "伊朗商品交易所"],
    ["قیمت پایه", "Base Price", "基准价格"],
    ["حجم عرضه", "Offering Volume", "挂牌供应量"],
    ["حجم معاملات", "Trading Volume", "成交量"],
    ["عوارض صادراتی", "Export Duty", "出口关税"],
    ["تحویل درب کارخانه", "Ex Works (EXW)", "工厂交货"],
    ["قیمت صادراتی", "Export Price", "出口价格"],
    ["بازار داخلی", "Domestic Market", "国内市场"],
    ["بازار صادراتی", "Export Market", "出口市场"],
    ["تن متریک", "Metric Ton", "公吨"],
    ["فولاد خام", "Crude Steel", "粗钢"],
    ["فولاد مبارکه", "Mobarakeh Steel Company", "穆巴拉克钢铁公司"],
    ["فولاد خوزستان", "Khouzestan Steel Company", "胡齐斯坦钢铁公司"]
  ];

  const lastRow = sheet.getLastRow();

  const existing = new Set(
    lastRow > 1
      ? sheet.getRange(2, 1, lastRow - 1, 1)
          .getDisplayValues().flat()
      : []
  );

  const newRows = glossary.filter(
    row => !existing.has(row[0])
  );

  if (newRows.length > 0) {

    sheet.getRange(
      lastRow + 1,
      1,
      newRows.length,
      3
    ).setValues(newRows);

  }

  sheet.setColumnWidth(1, 220);
  sheet.setColumnWidth(2, 280);
  sheet.setColumnWidth(3, 220);

  Logger.log("Steel glossary initialized.");
  Logger.log("New terms: " + newRows.length);
  Logger.log("Total terms: " + (sheet.getLastRow() - 1));

}

/*
 * IRAN STEEL NEWS
 * Backend Version: 0.4
 * Specialized Translation Engine
 */

function translateSteelNews(text, targetLanguage) {

  if (!text || !text.trim()) {
    return "";
  }

  const props = PropertiesService
    .getScriptProperties();

  const ss = SpreadsheetApp.openById(
    props.getProperty("SPREADSHEET_ID")
  );

  const sheet = ss.getSheetByName("GLOSSARY");

  const rows = sheet.getDataRange()
    .getDisplayValues().slice(1);

  const targetColumn =
    targetLanguage === "zh-CN" ? 2 : 1;

  function normalize(value) {
    return String(value)
      .replace(/ي/g, "ی")
      .replace(/ك/g, "ک")
      .replace(/\u200c/g, " ");
  }

  const glossary = rows
    .filter(row => row[0] && row[targetColumn])
    .map(row => ({
      source: normalize(row[0]).trim(),
      target: row[targetColumn].trim()
    }))
    .filter(item => item.source)
    .sort((a, b) =>
      b.source.length - a.source.length
    );

  let protectedText = normalize(text);

  const replacements = [];

  const prefix = "ZXQ" +
    Utilities.getUuid().replace(/-/g, "")
      .substring(0, 8).toUpperCase();

  glossary.forEach(function(item) {

    if (protectedText.includes(item.source)) {

      const marker = prefix +
        replacements.length + "QXZ";

      protectedText = protectedText
        .split(item.source).join(marker);

      replacements.push({
        marker: marker,
        target: item.target
      });

    }

  });

  let translated = LanguageApp.translate(
    protectedText,
    "fa",
    targetLanguage
  );

  const markersValid = replacements.every(
    item => {

      const expected = protectedText
        .split(item.marker).length - 1;

      const actual = translated
        .split(item.marker).length - 1;

      return expected === actual;

    }
  );

  if (!markersValid) {

    Logger.log(
      "Glossary warning: standard translation used."
    );

    return LanguageApp.translate(
      text, "fa", targetLanguage
    );

  }

  replacements.forEach(function(item) {

    translated = translated
      .split(item.marker)
      .join(item.target);

  });

  return translated;

}


/*
 * Translation Engine Test
 */

function testSteelTranslation() {

  const text =
    "قیمت شمش فولادی و آهن اسفنجی " +
    "در بورس کالای ایران افزایش یافت.";

  const english = translateSteelNews(
    text, "en"
  );

  const chinese = translateSteelNews(
    text, "zh-CN"
  );

  Logger.log("ORIGINAL: " + text);
  Logger.log("ENGLISH: " + english);
  Logger.log("CHINESE: " + chinese);

  Logger.log("Translation test completed.");

}

/*
 * IRAN STEEL NEWS
 * Backend Version: 0.5
 * Automatic News Categorization
 */

function classifySteelNews(text) {

  const normalized = String(text || "")
    .replace(/ي/g, "ی")
    .replace(/ك/g, "ک")
    .replace(/\u200c/g, " ")
    .replace(/\s+/g, " ");

  const categories = {

    OFFERING: [
      "عرضه", "اطلاعیه عرضه",
      "حجم عرضه", "عرضه هفتگی"
    ],

    TRADING: [
      "معاملات", "حجم معاملات",
      "تالار معاملات", "成交量"
    ],

    PRICE: [
      "قیمت", "نرخ", "قیمت پایه"
    ],

    EXPORT: [
      "صادرات", "صادراتی",
      "بازار صادرات", "FOB", "CFR"
    ],

    IMPORT: [
      "واردات", "وارداتی"
    ],

    PRODUCTION: [
      "تولید", "ظرفیت تولید",
      "خط تولید"
    ],

    ENERGY: [
      "برق", "گاز طبیعی", "انرژی",
      "قطعی گاز", "قطعی برق"
    ],

    CURRENCY: [
      "دلار", "تتر", "یورو",
      "نرخ ارز", "نرخ تسعیر"
    ],

    REGULATION: [
      "بخشنامه", "مقررات",
      "عوارض", "تعرفه", "مصوبه"
    ],

    LOGISTICS: [
      "حمل و نقل", "حمل ونقل",
      "کشتیرانی", "کرایه حمل",
      "راه آهن", "لجستیک"
    ],

    MARKET: [
      "بازار", "تقاضا", "رکود",
      "رونق بازار"
    ]

  };

  const products = {

    BILLET: ["شمش فولادی", "بیلت", "بلوم"],

    SLAB: ["تختال", "اسلب"],

    REBAR: ["میلگرد"],

    HRC: ["ورق گرم", "کلاف گرم"],

    CRC: ["ورق سرد", "کلاف سرد", "ورق روغنی"],

    GI: ["ورق گالوانیزه"],

    PPGI: ["ورق رنگی", "گالوانیزه رنگی"],

    DRI: ["آهن اسفنجی"],

    HBI: ["بریکت گرم"],

    PELLET: ["گندله"],

    CONCENTRATE: ["کنسانتره"],

    PIG_IRON: ["\u0686\u062f\u0646"],
    IRON_ORE: ["سنگ آهن"],

    SCRAP: ["قراضه", "ضایعات فولادی"],

    WIRE_ROD: ["وایرراد", "وایر راد", "مفتول فولادی"],

    SECTION: ["تیرآهن", "ناودانی", "نبشی"],

    PIPE: ["لوله فولادی", "لوله درزدار"]

  };

  function findMatches(dictionary) {

    return Object.keys(dictionary).filter(
      key => dictionary[key].some(
        word => normalized.toLowerCase()
          .includes(word.toLowerCase())
      )
    );

  }

  const foundCategories = findMatches(categories);
  const foundProducts = findMatches(products);

  return {

    categories: foundCategories.length
      ? foundCategories.join(",")
      : "GENERAL",

    products: foundProducts.length
      ? foundProducts.join(",")
      : "GENERAL"

  };

}


/*
 * Categorization Test
 */

function testNewsClassification() {

  const text =
    "حجم عرضه شمش فولادی و آهن اسفنجی " +
    "در بورس کالای ایران افزایش یافت. " +
    "قیمت پایه ورق گرم نیز تغییر کرد.";

  const result = classifySteelNews(text);

  Logger.log(
    "Categories: " + result.categories
  );

  Logger.log(
    "Products: " + result.products
  );

}

function upgradeDatabaseV05() {

  const props = PropertiesService
    .getScriptProperties();

  const ss = SpreadsheetApp.openById(
    props.getProperty("SPREADSHEET_ID")
  );

  const sheet = ss.getSheetByName("NEWS");

  const headers = sheet.getRange(
    1, 1, 1, sheet.getLastColumn()
  ).getDisplayValues()[0];

  if (!headers.includes("Product_Category")) {

    const col = sheet.getLastColumn() + 1;

    sheet.getRange(1, col)
      .setValue("Product_Category")
      .setBackground("#17334D")
      .setFontColor("#FFFFFF")
      .setFontWeight("bold");

    sheet.setColumnWidth(col, 200);

  }

  Logger.log("Database V0.5 upgrade completed.");

}

/*
 * IRAN STEEL NEWS
 * Backend Version: 0.6
 * Media Storage Initialization
 */

function setupMediaStorage() {

  const props = PropertiesService
    .getScriptProperties();

  let folderId = props.getProperty(
    "MEDIA_FOLDER_ID"
  );

  if (!folderId) {

    const folder = DriveApp.createFolder(
      "Iran Steel News - Media"
    );

    folderId = folder.getId();

    props.setProperty(
      "MEDIA_FOLDER_ID", folderId
    );

  }

  const ss = SpreadsheetApp.openById(
    props.getProperty("SPREADSHEET_ID")
  );

  const sheet = ss.getSheetByName("NEWS");

  const headers = [
    "Media_Drive_ID",
    "Media_Status"
  ];

  headers.forEach(function(header) {

    const existing = sheet.getRange(
      1, 1, 1, sheet.getLastColumn()
    ).getDisplayValues()[0];

    if (!existing.includes(header)) {

      const col = sheet.getLastColumn() + 1;

      if (col > sheet.getMaxColumns()) {
        sheet.insertColumnAfter(
          sheet.getMaxColumns()
        );
      }

      sheet.getRange(1, col)
        .setValue(header)
        .setBackground("#17334D")
        .setFontColor("#FFFFFF")
        .setFontWeight("bold");

      sheet.setColumnWidth(col, 220);

    }

  });

  Logger.log("Media storage initialized.");
  Logger.log("Google Drive folder ready.");
  Logger.log("Database V0.6 upgraded.");

}

/*
 * IRAN STEEL NEWS
 * Backend Version: 0.7
 * Automatic Image Downloader
 */

function processNewsMedia() {

  const lock = LockService.getScriptLock();

  if (!lock.tryLock(5000)) {
    Logger.log("Another process is running.");
    return;
  }

  try {

    const props = PropertiesService
      .getScriptProperties();

    const token = props.getProperty(
      "TELEGRAM_BOT_TOKEN"
    );

    const folderId = props.getProperty(
      "MEDIA_FOLDER_ID"
    );

    const spreadsheetId = props.getProperty(
      "SPREADSHEET_ID"
    );

    if (!token || !folderId || !spreadsheetId) {
      throw new Error("Missing configuration.");
    }

    const folder = DriveApp.getFolderById(
      folderId
    );

    const ss = SpreadsheetApp.openById(
      spreadsheetId
    );

    const sheet = ss.getSheetByName("NEWS");

    const rows = sheet.getDataRange()
      .getDisplayValues();

    const maxSize = 2 * 1024 * 1024;

    let downloaded = 0;
    let attempted = 0;
    let errors = 0;

    for (let i = 1; i < rows.length; i++) {

      const newsId = rows[i][0];
      const mediaType = rows[i][11];
      const mediaId = rows[i][12];
      const driveId = rows[i][17];
      const mediaStatus = rows[i][18];

      if (
        mediaType !== "PHOTO" ||
        !mediaId ||
        driveId ||
        mediaStatus === "TOO_LARGE" ||
        mediaStatus === "UNSUPPORTED"
      ) {
        continue;
      }

      if (attempted >= 5) {
        break;
      }

      attempted++;

      const rowNumber = i + 1;

      try {

        const filename = newsId + ".jpg";

        const existingFiles =
          folder.getFilesByName(filename);

        if (existingFiles.hasNext()) {

          const existingFile =
            existingFiles.next();

          sheet.getRange(rowNumber, 18, 1, 2)
            .setValues([[
              existingFile.getId(),
              "DOWNLOADED"
            ]]);

          continue;

        }

        const apiUrl =
          "https://api.telegram.org/bot"
          + token + "/getFile";

        const response = UrlFetchApp.fetch(
          apiUrl, {
            method: "post",
            contentType: "application/json",
            payload: JSON.stringify({
              file_id: mediaId
            }),
            muteHttpExceptions: true
          }
        );

        const result = JSON.parse(
          response.getContentText()
        );

        if (!result.ok ||
            !result.result.file_path) {

          throw new Error("Media lookup failed.");

        }

        if (result.result.file_size > maxSize) {

          sheet.getRange(rowNumber, 19)
            .setValue("TOO_LARGE");

          continue;

        }

        const downloadUrl =
          "https://api.telegram.org/file/bot"
          + token + "/"
          + result.result.file_path;

        const fileResponse = UrlFetchApp.fetch(
          downloadUrl, {
            muteHttpExceptions: true
          }
        );

        if (fileResponse.getResponseCode() !== 200) {

          throw new Error("Download failed.");

        }

        const blob = fileResponse.getBlob();

        if (blob.getBytes().length > maxSize) {

          sheet.getRange(rowNumber, 19)
            .setValue("TOO_LARGE");

          continue;

        }

        if (!isJpegPhoto_(blob.getBytes())) {

          sheet.getRange(rowNumber, 19)
            .setValue("UNSUPPORTED");

          continue;

        }

        blob.setContentType("image/jpeg");
        blob.setName(filename);

        const file = folder.createFile(blob);

        sheet.getRange(rowNumber, 18, 1, 2)
          .setValues([[
            file.getId(),
            "DOWNLOADED"
          ]]);

        SpreadsheetApp.flush();

        downloaded++;

        Logger.log("Image saved: " + newsId);

      } catch (error) {

        errors++;

        sheet.getRange(rowNumber, 19)
          .setValue("RETRY");

        Logger.log("Media error: " + newsId);

      }

    }

    Logger.log("Images downloaded: " + downloaded);
    Logger.log("Errors: " + errors);
    Logger.log("Media processing completed.");

  } finally {

    lock.releaseLock();

  }

}

/*
 * IRAN STEEL NEWS
 * Backend Version: 0.8
 * OCR Database Initialization
 */

function setupOCRDatabase() {

  const props = PropertiesService
    .getScriptProperties();

  const ss = SpreadsheetApp.openById(
    props.getProperty("SPREADSHEET_ID")
  );

  const sheet = ss.getSheetByName("NEWS");

  const headers = [
    "OCR_Persian",
    "OCR_English",
    "OCR_Chinese",
    "OCR_Status"
  ];

  headers.forEach(function(header) {

    const existing = sheet.getRange(
      1, 1, 1, sheet.getLastColumn()
    ).getDisplayValues()[0];

    if (!existing.includes(header)) {

      const col = sheet.getLastColumn() + 1;

      if (col > sheet.getMaxColumns()) {

        sheet.insertColumnAfter(
          sheet.getMaxColumns()
        );

      }

      sheet.getRange(1, col)
        .setValue(header)
        .setBackground("#17334D")
        .setFontColor("#FFFFFF")
        .setFontWeight("bold");

      sheet.setColumnWidth(col, 250);

    }

  });

  Logger.log("OCR database initialized.");
  Logger.log("Backend V0.8 schema ready.");

}

/*
 * Automatic Image OCR
 */

function processNewsOCR() {

  const lock = LockService.getScriptLock();

  if (!lock.tryLock(5000)) {
    Logger.log("Another process is running.");
    return;
  }

  try {

    const props = PropertiesService
      .getScriptProperties();

    const ss = SpreadsheetApp.openById(
      props.getProperty("SPREADSHEET_ID")
    );

    const sheet = ss.getSheetByName("NEWS");

    const rows = sheet.getDataRange()
      .getDisplayValues();

    let processed = 0;
    let attempted = 0;
    let errors = 0;

    for (let i = 1; i < rows.length; i++) {

      const newsId = rows[i][0];
      const driveId = rows[i][17];
      const mediaStatus = rows[i][18];
      const ocrStatus = rows[i][22];

      if (
        !driveId ||
        mediaStatus !== "DOWNLOADED" ||
        ocrStatus === "REVIEW_REQUIRED" ||
        ocrStatus === "APPROVED" ||
        ocrStatus === "NO_TEXT" ||
        ocrStatus === "TOO_LONG" ||
        ocrStatus === "ERROR_REVIEW"
      ) {
        continue;
      }

      if (attempted >= 2) {
        break;
      }

      attempted++;

      const rowNumber = i + 1;

      let temporaryDocId = null;

      try {

        const imageFile =
          DriveApp.getFileById(driveId);

        const blob = imageFile.getBlob();

        const doc = Drive.Files.create(

          {
            name: "TEMP_OCR_" + newsId,
            mimeType:
              "application/vnd.google-apps.document"
          },

          blob,

          {
            ocrLanguage: "fa",
            fields: "id"
          }

        );

        temporaryDocId = doc.id;

        const persianText =
          DocumentApp.openById(
            temporaryDocId
          ).getBody().getText().trim();

        if (!persianText) {

          sheet.getRange(rowNumber, 23)
            .setValue("NO_TEXT");

          continue;

        }

        if (persianText.length > 4500) {

          sheet.getRange(rowNumber, 23)
            .setValue("TOO_LONG");

          continue;

        }

        const englishText =
          translateSteelNews(
            persianText, "en"
          );

        const chineseText =
          translateSteelNews(
            persianText, "zh-CN"
          );

        function safeText(value) {

          return /^[=+\-@]/.test(value)
            ? "'" + value
            : value;

        }

        sheet.getRange(
          rowNumber, 20, 1, 4
        ).setValues([[

          safeText(persianText),
          safeText(englishText),
          safeText(chineseText),
          "REVIEW_REQUIRED"

        ]]);

        SpreadsheetApp.flush();

        processed++;

        Logger.log(
          "OCR successful: " + newsId
        );

      } catch (error) {

        errors++;

        sheet.getRange(rowNumber, 23)
          .setValue("ERROR_REVIEW");

        Logger.log(
          "OCR error: " + newsId
          + " - " + error.message
        );

      } finally {

        if (temporaryDocId) {

          try {

            DriveApp.getFileById(
              temporaryDocId
            ).setTrashed(true);

          } catch (cleanupError) {

            Logger.log(
              "Temporary document cleanup failed."
            );

          }

        }

      }

    }

    Logger.log("OCR processed: " + processed);
    Logger.log("OCR errors: " + errors);
    Logger.log("OCR processing completed.");

  } finally {

    lock.releaseLock();

  }

}

/*
 * IRAN STEEL NEWS
 * Backend Version: 0.9
 * Public News API
 */

function doGet(e) {

  try {

    const props = PropertiesService
      .getScriptProperties();

    const ss = SpreadsheetApp.openById(
      props.getProperty("SPREADSHEET_ID")
    );

    const sheet = ss.getSheetByName("NEWS");

    const rows = sheet.getDataRange()
      .getDisplayValues();

    const headers = rows[0];

    const col = {};

    headers.forEach((header, index) => {
      col[header] = index;
    });

    const params = e && e.parameter
      ? e.parameter : {};

    if (params.image !== undefined) return publicNewsImage_(rows, col, String(params.image));
    const limit = Math.max(
      1,
      Math.min(100, parseInt(params.limit, 10) || 30)
    );

    function value(row, name) {
      return row[col[name]] || "";
    }

    const articles = rows.slice(1)

      .filter(row =>
        value(row, "Status") === "PUBLISHED"
      )

      .reverse()
      .slice(0, limit)

      .map(row => {

        const ocrApproved =
          value(row, "OCR_Status") === "APPROVED";

        return {

          id: value(row, "News_ID"),
          date: value(row, "Published_Date"),
          source: value(row, "Source"),

          title_en: value(row, "English_Title"),

          content_en: value(row, "English_Text"),

          content_zh: value(row, "Chinese_Text"),

          categories: value(row, "Category"),

          products: value(row, "Product_Category"),

          media_type: value(row, "Media_Type"),

          has_image:
            value(row, "Media_Status") === "DOWNLOADED",

          original_link: value(row, "Original_Link"),

          ocr_en: ocrApproved
            ? value(row, "OCR_English") : "",

          ocr_zh: ocrApproved
            ? value(row, "OCR_Chinese") : ""

        };

      });

    return jsonResponse({

      success: true,
      application: "Iran Steel News",
      version: "0.10",
      updated_at: new Date().toISOString(),
      count: articles.length,
      articles: articles

    });

  } catch (error) {

    Logger.log("News API error.");

    return jsonResponse({

      success: false,
      message: "News service unavailable."

    });

  }

}


function jsonResponse(data) {

  return ContentService
    .createTextOutput(JSON.stringify(data))
    .setMimeType(ContentService.MimeType.JSON);

}


function testNewsAPI() {

  const response = doGet({
    parameter: {
      limit: "10"
    }
  });

  Logger.log(response.getContent());

}

// Public media is addressed only by published news ID, never a Drive ID.
function publicNewsImage_(sheetRows, col, id) {
  const unavailable = () => jsonResponse({success:false,message:"Image unavailable."});
  if (!/^-?\d+_\d+$/.test(id) || id.length > 64) return unavailable();
  const row = sheetRows.slice(1).find(r => r[col.News_ID] === id &&
    r[col.Status] === "PUBLISHED" && r[col.Media_Type] === "PHOTO" &&
    r[col.Media_Status] === "DOWNLOADED");
  if (!row || !row[col.Media_Drive_ID]) return unavailable();
  try {
    const file = DriveApp.getFileById(row[col.Media_Drive_ID]);
    const folderId = PropertiesService.getScriptProperties().getProperty("MEDIA_FOLDER_ID");
    if (!folderId || file.isTrashed() || file.getName() !== id + ".jpg" ||
        file.getMimeType() !== "image/jpeg" || file.getSize() > 2*1024*1024) return unavailable();
    const parents = file.getParents();
    let allowed = false;
    while (parents.hasNext()) if (parents.next().getId() === folderId) allowed = true;
    if (!allowed) return unavailable();
    const bytes = file.getBlob().getBytes();
    if (bytes.length < 3 || bytes.length > 2*1024*1024 ||
        (bytes[0]&255)!==255 || (bytes[1]&255)!==216 || (bytes[2]&255)!==255) return unavailable();
    return jsonResponse({success:true,mime:"image/jpeg",data:Utilities.base64Encode(bytes)});
  } catch (_) { return unavailable(); }
}

function isJpegPhoto_(bytes) {
  return bytes && bytes.length >= 4 && (bytes[0]&255)===255 && (bytes[1]&255)===216 && (bytes[2]&255)===255;
}
