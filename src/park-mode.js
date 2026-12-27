// Spec 0210: High Park always opens as the full "expanded" park (terrain, cherry hill, forest, streamed sectors). `?park=basic` is a development opt-out that
// opens the small north snapshot instead (fast to load, for tools and tests); `?park=expanded` still works and means the same as no value.
export const parkIsExpanded=(search=globalThis.location?.search??'')=>new URLSearchParams(search).get('park')!=='basic';
