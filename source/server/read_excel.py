"""Read-only XLSX extraction for the local price import. No macros or formulas run."""
import sys,io,json,zipfile,datetime
def main():
    data=sys.stdin.buffer.read(5*1024*1024+1)
    if len(data)>5*1024*1024: raise ValueError("FILE_TOO_LARGE")
    with zipfile.ZipFile(io.BytesIO(data)) as archive:
        infos=archive.infolist()
        if len(infos)>600 or sum(info.file_size for info in infos)>30*1024*1024: raise ValueError("ZIP_LIMIT")
        for info in infos:
            if "vbaproject" in info.filename.lower() or info.flag_bits&1: raise ValueError("MACROS_OR_ENCRYPTION_NOT_ALLOWED")
            if info.file_size>10*1024*1024 or info.file_size/max(1,info.compress_size)>200: raise ValueError("ZIP_RATIO_LIMIT")
            if info.filename.endswith(".xml"):
                raw=archive.read(info)
                if b"<!DOCTYPE" in raw.upper() or b"<!ENTITY" in raw.upper(): raise ValueError("XML_ENTITY_NOT_ALLOWED")
    from openpyxl import load_workbook
    book=load_workbook(io.BytesIO(data),read_only=True,data_only=False,keep_links=False)
    sheet=book["Prices"] if "Prices" in book.sheetnames else book.worksheets[0]
    if sheet.max_row>5001 or sheet.max_column>40: raise ValueError("SHEET_LIMIT")
    values=list(sheet.iter_rows())
    if len(values)<2: raise ValueError("EMPTY_SHEET")
    headers=[str(cell.value or "").strip() for cell in values[0]]
    if len(headers)!=len(set(headers)) or not all(headers): raise ValueError("INVALID_HEADERS")
    rows=[]
    for i,cells in enumerate(values[1:],start=2):
        if not any(c.value is not None for c in cells): continue
        row={}
        for header,cell in zip(headers,cells):
            if cell.data_type=="f": raise ValueError("FORMULA_NOT_ALLOWED_ROW_"+str(i))
            value=cell.value
            if isinstance(value,(datetime.datetime,datetime.date)): value=value.isoformat()
            row[header]="" if value is None else value
        rows.append(row)
    print(json.dumps({"success":True,"sheet":sheet.title,"rows":rows},ensure_ascii=True))
try:
    main()
except Exception as error:
    print(json.dumps({"success":False,"error":str(error)},ensure_ascii=True))
    sys.exit(1)
