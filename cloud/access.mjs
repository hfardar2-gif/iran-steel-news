export function canManage(request,env){
 const expected=String(env.PREVIEW_OWNER_EMAIL||'').trim().toLowerCase();
 const id=request.headers.get('oai-authenticated-user-id');
 const email=String(request.headers.get('oai-authenticated-user-email')||'').trim().toLowerCase();
 return Boolean(expected&&id&&email===expected);
}
