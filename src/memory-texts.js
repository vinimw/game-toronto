// Specs 0123 and 0145: the languages a memory can be read in. English is the language of the game and the default; the player can switch on
// the memory itself. The words are the owner's and are not in the repository: they live in assets/memory-uploads/memory-texts.json and,
// sealed, in public/assets/memories/locked/. How to add or change one: docs/LEMBRANCAS-CRIPTOGRAFADAS.md.
export const DEFAULT_LANGUAGE='en';
export const LANGUAGES={en:'English','pt-BR':'Português',ko:'한국어'};

// What a memory says where nothing can open it: a build or a development server without the key.
export const LOCKED_TEXTS={en:{label:'LOCKED MEMORY',title:'A locked memory',paragraphs:['This memory is locked.'],imageAlt:''}};

// Development content unavailable is different from an undiscovered memory.
export const UNAVAILABLE_TEXTS={en:{label:'MEMORY CONTENT',title:'Memory content unavailable',paragraphs:['This memory was found, but its content could not be loaded. Please reload the game. Your discovery is saved.'],imageAlt:''}};
