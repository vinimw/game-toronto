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
  'home-balcony':{
    en:{
      label:'HOME · MEMORY 02',
      title:'You were the view',
      paragraphs:[
        'My love, do you remember when we first saw this place? We imagined spending so many hours sitting here, enjoying the view and each other’s company.',
        'It didn’t quite turn out the way we’d imagined, but this little corner still held a beautiful part of our story.',
        'I often came here to think about life and feel grateful that I got to share another day with you.',
        'The view was beautiful, but what made this place special was knowing I was sharing that chapter of my life with you.',
      ],
      imageAlt:'The two of them in armchairs by the window at night, holding hands while she points at the city lights.',
    },
    'pt-BR':{
      label:'CASA · LEMBRANÇA 02',
      title:'A vista era você',
      paragraphs:[
        'Meu amor, lembra de quando vimos este lugar pela primeira vez? A gente imaginou tantas horas sentados aqui, curtindo a vista e a companhia um do outro.',
        'Não foi bem como imaginávamos, mas esse cantinho também guardou um pedaço bonito da nossa história.',
        'Muitas vezes, eu vinha aqui para pensar na vida e agradecer por poder dividir mais um dia com você.',
        'A vista era linda, mas o que fazia esse lugar ser especial era saber que eu estava vivendo tudo aquilo com você.',
      ],
      imageAlt:'Os dois nas poltronas junto à janela, à noite, de mãos dadas, enquanto ela aponta as luzes da cidade.',
    },
    ko:{
      label:'우리 집 · 추억 02',
      title:'내게 가장 아름다운 풍경은 너였어',
      paragraphs:[
        '자기야, 우리 처음 이곳을 봤을 때 기억나? 여기 나란히 앉아서 풍경도 보고, 서로 곁에 있는 것만으로도 행복한 시간을 오래오래 보내자고 했잖아.',
        '생각했던 대로 되지는 않았지만, 이 작은 공간에도 우리 이야기의 아름다운 한 조각이 남아 있어.',
        '난 종종 여기 와서 이런저런 생각을 하곤 했어. 너와 또 하루를 함께할 수 있다는 게 참 고마웠거든.',
        '풍경도 참 예뻤지만, 이곳이 특별했던 건 그 모든 시간을 너와 함께하고 있다는 사실 때문이었어.',
      ],
      imageAlt:'밤의 창가 안락의자에 앉아 손을 맞잡은 두 사람. 그녀가 도시의 불빛을 가리키고 있다.',
    },
  },
};
