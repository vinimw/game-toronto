// Spec 0123: the words of the owner's memories, one entry per language. English is the language of the game and the default;
// the player can switch on the memory itself. This is the only file of src/ that may hold text in another language
// (.claude/rules/english-only.md). The Portuguese is the owner's own text: never rephrase it.
// After changing Korean text run tools/art/build_memory_font.py, which keeps only the letters used here.
export const DEFAULT_LANGUAGE='en';
export const LANGUAGES={en:'English','pt-BR':'Português',ko:'한국어'};

export const MEMORY_TEXTS={
  'home-bed':{
    en:{
      label:'HOME · MEMORY 01',
      title:'Our place in the world',
      paragraphs:[
        'To think that this is where we spent so many days full of love, falling asleep and waking up side by side.',
        'Between the hugs, the long talks and the calm of having you near, so much of our story was written right here.',
        'I like to believe that all of this is only the beginning of a great love, with so many chapters still ahead of us.',
        'Oh, and don’t worry: no bedbugs here! Hahaha.',
      ],
      imageAlt:'The two of them asleep in each other’s arms, holding hands under the duvet.',
    },
    'pt-BR':{
      label:'CASA · LEMBRANÇA 01',
      title:'Nosso lugar no mundo',
      paragraphs:[
        'E pensar que foi aqui que vivemos tantos dias cheios de carinho, adormecendo e acordando lado a lado.',
        'Entre abraços, conversas e a tranquilidade de ter você por perto, construímos boa parte da nossa história.',
        'Gosto de acreditar que tudo isso é só o começo de um grande amor, com tantos capítulos ainda por viver.',
        'Ah, e pode ficar tranquila: aqui não temos bedbugs! Hahaha.',
      ],
      imageAlt:'Os dois dormindo abraçados, de mãos juntas sob o edredom.',
    },
    ko:{
      label:'우리 집 · 추억 01',
      title:'세상 속 우리만의 자리',
      paragraphs:[
        '생각해 보면 바로 여기였어. 나란히 잠들고 나란히 눈뜨면서, 사랑 가득한 날들을 참 많이도 보낸 곳.',
        '꼭 안아 주던 순간들, 도란도란 나누던 이야기, 네가 곁에 있다는 것만으로 편안하던 마음. 우리 이야기는 그렇게 여기서 차곡차곡 쌓였어.',
        '나는 이 모든 게 아주 큰 사랑의 시작일 뿐이라고 믿고 싶어. 우리가 함께 써 갈 이야기가 아직 이렇게나 많이 남았으니까.',
        '아, 그리고 걱정 마. 여긴 빈대 없어! ㅋㅋㅋ',
      ],
      imageAlt:'이불 속에서 두 손을 맞잡고 꼭 껴안은 채 잠든 두 사람.',
    },
  },
};
