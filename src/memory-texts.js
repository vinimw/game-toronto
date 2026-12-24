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
  'home-kitchen':{
    en:{
      label:'HOME · MEMORY 03',
      title:'My way of saying I love you',
      paragraphs:[
        'My love, cooking for you has always been one of my favorite ways to say I love you.',
        'I kept trying to learn, get the seasoning right, and put a little more care into every dish, because I wanted to give you my very best.',
        'And when you were the one cooking... wow, it was like something out of MasterChef! I loved seeing the love and care you put into everything.',
        'How lucky I was to share both the table and my life with you. Every dish we made held a little of our love.',
      ],
      imageAlt:'The two of them laughing in the kitchen with flour on their noses: she holds a heart of dough, he rests his hand on the rolling pin.',
    },
    'pt-BR':{
      label:'CASA · LEMBRANÇA 03',
      title:'Meu jeito de dizer eu te amo',
      paragraphs:[
        'Meu amor, cozinhar para você sempre foi um dos meus jeitos favoritos de dizer que te amo.',
        'Eu tentava aprender, acertar o tempero e caprichar um pouquinho mais, porque queria te oferecer o meu melhor.',
        'E quando era você quem cozinhava... nossa, parecia coisa de MasterChef! Eu ficava encantado com o carinho e o cuidado que você colocava em tudo.',
        'Que sorte a minha poder dividir a mesa e a vida com você. Cada prato que a gente preparava tinha um pouquinho do nosso amor.',
      ],
      imageAlt:'Os dois rindo na cozinha, com farinha no nariz: ela segura um coração de massa e ele apoia a mão no rolo.',
    },
    ko:{
      label:'우리 집 · 추억 03',
      title:'사랑한다고 말하는 나만의 방법',
      paragraphs:[
        '자기야, 너를 위해 요리하는 건 내가 사랑한다고 말하는 가장 좋아하는 방법 중 하나였어.',
        '더 배우고, 간도 잘 맞추고, 조금이라도 더 정성껏 만들려고 했어. 너한테 내가 할 수 있는 가장 좋은 걸 해주고 싶었거든.',
        '그리고 네가 요리할 때는… 와, 정말 마스터셰프가 따로 없었지! 뭐든 사랑과 정성을 담아 하는 네 모습에 늘 감탄했어.',
        '너와 함께 식탁에 앉고, 삶을 나눌 수 있어서 난 참 운이 좋았어. 우리가 만든 음식 하나하나에는 우리의 사랑이 조금씩 담겨 있었어.',
      ],
      imageAlt:'코에 밀가루를 묻힌 채 주방에서 웃고 있는 두 사람. 그녀는 하트 모양 반죽을 들고, 그는 밀대에 손을 얹고 있다.',
    },
  },
  'home-coffee':{
    en:{
      label:'HOME · MEMORY 04',
      title:'Our mornings, my love',
      paragraphs:[
        'My love, I remember so fondly making coffee for you every day.',
        'Especially at the beginning, when it tasted terrible and you still told me it was good. To this day, I don’t know whether that was love or a whole lot of courage on your part. Hahaha.',
        'I miss our morning conversations, deciding together what to do that day, and lingering at the table with you just a little longer.',
        'Sharing the start of the day with you made everything feel more beautiful. Who knew I’d miss something as simple as coffee together so much?',
      ],
      imageAlt:'The two of them at the breakfast table, foreheads together, touching their coffee mugs while the steam draws a heart.',
    },
    'pt-BR':{
      label:'CASA · LEMBRANÇA 04',
      title:'Nossas manhãs, meu amor',
      paragraphs:[
        'Meu amor, lembro com carinho de preparar café para você todos os dias.',
        'Principalmente no começo, quando ele saía horrível e, mesmo assim, você dizia que estava bom. Até hoje não sei se era amor ou muita coragem sua. Hahaha.',
        'Sinto falta das nossas conversas pela manhã, de decidir juntos o que fazer no dia e de ficar mais um pouquinho à mesa com você.',
        'Dividir o começo do dia com você fazia tudo parecer mais bonito. Quem diria que eu sentiria tanta saudade de algo tão simples quanto um café a dois?',
      ],
      imageAlt:'Os dois à mesa do café da manhã, de testas coladas, brindando com as xícaras enquanto o vapor desenha um coração.',
    },
    ko:{
      label:'우리 집 · 추억 04',
      title:'자기야, 우리의 아침이 그리워',
      paragraphs:[
        '자기야, 매일 너한테 커피를 내려주던 시간이 참 따뜻한 기억으로 남아 있어.',
        '특히 처음에는 맛이 정말 형편없었는데도 넌 맛있다고 해줬잖아. 그게 사랑이었는지, 네가 정말 용감했던 건지는 아직도 모르겠어. 하하.',
        '아침마다 나누던 이야기, 그날 뭘 할지 함께 정하던 시간, 너랑 식탁에 조금만 더 앉아 있고 싶던 그 순간들이 그리워.',
        '너와 하루를 시작하면 모든 게 더 아름답게 느껴졌어. 둘이 커피 한 잔 마시는 소소한 시간이 이렇게까지 그리워질 줄 누가 알았겠어?',
      ],
      imageAlt:'아침 식탁에서 이마를 맞대고 커피잔을 부딪치는 두 사람. 김이 하트 모양으로 피어오른다.',
    },
  },
  'home-delivery':{
    en:{
      label:'HOME · MEMORY 05',
      title:'The best part was coming home to you',
      paragraphs:[
        'My love, I remember rushing to get changed and pick up your order — or ours, when we were both hungry.',
        'At the time, it seemed like just another little task in our day. Now I realize how much love there was in going downstairs, picking up the food, and coming back to you.',
        'I miss every detail of our life together, even those simplest moments.',
        'If picking up the delivery meant coming home and finding you there again, I’d go with the biggest smile in the world. And I’d try not to steal a single fry on the way. Hahaha.',
      ],
      imageAlt:'The two of them at the front door: he holds the delivery bag and sneaks a fry, and she catches him with a smile.',
    },
    'pt-BR':{
      label:'CASA · LEMBRANÇA 05',
      title:'O melhor era voltar para você',
      paragraphs:[
        'Meu amor, lembro de correr para me trocar e ir buscar o seu pedido — ou o nosso, quando a fome era dos dois.',
        'Na hora, parecia só mais uma pequena tarefa do dia. Hoje, percebo quanto carinho havia em descer, pegar a comida e voltar para você.',
        'Sinto falta de cada detalhe da nossa vida juntos, até desses momentos tão simples.',
        'Se buscar o delivery significasse chegar em casa e encontrar você outra vez, eu iria com o maior sorriso do mundo. E tentaria não roubar nenhuma batatinha no caminho. Hahaha.',
      ],
      imageAlt:'Os dois na porta de casa: ele segura a sacola do delivery e rouba uma batatinha, e ela o pega no flagra, sorrindo.',
    },
    ko:{
      label:'우리 집 · 추억 05',
      title:'가장 좋았던 건 네게 돌아오는 길',
      paragraphs:[
        '자기야, 네가 시킨 음식을 가지러 가려고 서둘러 옷을 갈아입던 게 기억나. 둘 다 배고픈 날엔 우리 둘이 먹을 음식이었지.',
        '그땐 그저 하루의 작은 심부름처럼 느껴졌어. 그런데 이제야 알겠어. 아래층에 내려가 음식을 받아서 네 곁으로 돌아오는 그 일에도 얼마나 많은 사랑이 담겨 있었는지.',
        '너와 함께한 일상의 모든 순간이 그리워. 그렇게 소소했던 순간들까지도.',
        '음식을 가지러 다녀오면 집에서 다시 너를 만날 수 있는 거라면, 난 세상에서 가장 환한 미소를 지으며 다녀올 거야. 오는 길에 감자튀김 하나도 몰래 안 먹도록 노력할게. 하하.',
      ],
      imageAlt:'현관 앞의 두 사람. 그는 배달 봉투를 든 채 감자튀김을 몰래 먹으려 하고, 그녀는 웃으며 바라본다.',
    },
  },
  'home-bathtub':{
    en:{
      label:'HOME · MEMORY 06',
      title:'Always sweet-smelling, my love',
      paragraphs:[
        'Woooow, my love... you decided to take a shower? Finally, huh? Hahaha.',
        'I remember when you’d say you weren’t in the mood, and I’d sniff your armpit just to check whether you still smelled nice. And, to my surprise, you always did!',
        'But let’s be honest: nothing beats a shower to leave us feeling lighter, comfortable, and ready to enjoy the day.',
        'I even miss those silly little moments of ours. Being so at ease with you that we could tease each other, laugh about anything, and find affection in the simplest things. Even an armpit inspection. Hahaha.',
      ],
      imageAlt:'The two of them in the bathroom: she lifts her arm with a proud look, and he leans in to sniff and gives a thumbs up.',
    },
    'pt-BR':{
      label:'CASA · LEMBRANÇA 06',
      title:'Sempre cheirosa, meu amor',
      paragraphs:[
        'Uaaaaau, meu amor... decidiu tomar banho? Finalmente, hein? Hahaha.',
        'Lembro de quando você dizia que não estava com vontade, e eu ia cheirar o seu suvaco só para conferir se você ainda estava cheirosa. E, para minha surpresa, você sempre estava!',
        'Mas vamos combinar: nada como um banho para deixar a gente mais leve, à vontade e pronto para aproveitar o dia.',
        'Eu sinto saudade até dessas nossas bobagens. Da liberdade de brincar com você, rir de tudo e encontrar carinho nas coisas mais simples. Até numa inspeção de suvaco. Hahaha.',
      ],
      imageAlt:'Os dois no banheiro: ela levanta o braço, toda orgulhosa, e ele se inclina para cheirar e faz joinha.',
    },
    ko:{
      label:'우리 집 · 추억 06',
      title:'언제나 향기로운 내 사랑',
      paragraphs:[
        '우와아, 자기야… 드디어 샤워하기로 한 거야? 드디어, 응? 하하.',
        '네가 씻기 귀찮다고 하면, 난 아직도 좋은 냄새가 나는지 확인한다며 네 겨드랑이 냄새를 맡아보곤 했잖아. 그런데 신기하게도 넌 늘 좋은 냄새가 났어!',
        '그래도 솔직히, 샤워하고 나면 몸도 마음도 가벼워지고 편안해져서 하루를 더 기분 좋게 보낼 수 있잖아.',
        '난 그런 우리만의 장난까지도 그리워. 너랑 편하게 장난치고, 별것 아닌 일에도 함께 웃고, 아주 사소한 순간에도 서로의 사랑을 느끼던 것들. 겨드랑이 검사 같은 것까지도 말이야. 하하.',
      ],
      imageAlt:'욕실에 있는 두 사람. 그녀는 자랑스럽게 팔을 들고, 그는 몸을 기울여 냄새를 맡으며 엄지를 치켜세운다.',
    },
  },
  // Spec 0142: at Second Cup, after an iced coffee.
  'second-cup':{
    en:{
      label:'SECOND CUP · MEMORY 07',
      title:'Over coffee and plans',
      paragraphs:[
        'My love, it feels so good to remember our coffees at Second Cup. Between sips, we’d talk, make plans, and simply enjoy each other’s company.',
        'That was where you met your “best friend,” Paul. Hahaha. I always found your reaction so funny and sweet when you saw him, because you didn’t really want to chat much.',
        'But he did end up recommending a few places where we could go out and eat together, just the two of us.',
        'That café holds so many funny stories and so much of our affection. I love remembering all of it with you. I love you so much, my love.',
      ],
      imageAlt:'The two of them at a café table: she sips her coffee and glances at him while he whispers to her behind his hand. Over them, a photo of Second Cup on Spadina Road.',
    },
    'pt-BR':{
      label:'SECOND CUP · LEMBRANÇA 07',
      title:'Entre cafés e planos',
      paragraphs:[
        'Meu amor, como é bom lembrar dos nossos cafés no Second Cup. Entre um gole e outro, a gente conversava, fazia planos e aproveitava a companhia um do outro.',
        'Foi ali que você conheceu o seu “melhor amigo”, o Paul. Hahaha. Eu achava tão engraçadinha a sua reação quando via ele, porque você não queria conversar muito.',
        'Mas ele acabou nos indicando alguns lugares para sairmos e comermos juntos, só nós dois.',
        'Esse café guardou tantas histórias engraçadas e tanto carinho nosso. Eu amo lembrar de tudo isso com você. Te amo muito, meu amor.',
      ],
      imageAlt:'Os dois à mesa do café: ela toma um gole e olha para ele, que cochicha com a mão na boca. Acima deles, uma foto do Second Cup na Spadina Road.',
    },
    ko:{
      label:'SECOND CUP · 추억 07',
      title:'커피 한 잔에 담긴 이야기와 계획',
      paragraphs:[
        '자기야, Second Cup에서 함께 마시던 커피를 떠올리면 참 좋아. 한 모금씩 마시면서 이야기도 나누고, 이런저런 계획도 세우고, 그냥 서로 곁에 있는 시간을 즐겼잖아.',
        '거기서 네 “절친” 폴도 만났지. 하하. 사실 넌 별로 오래 이야기하고 싶지 않았잖아. 그래서 그를 볼 때마다 네가 보이던 반응이 난 참 귀엽고 웃겼어.',
        '그래도 그가 우리 둘이 데이트하면서 함께 밥 먹으러 갈 만한 곳을 몇 군데 알려주기도 했지.',
        '그 카페에는 웃긴 이야기들도, 우리가 나눈 사랑도 참 많이 담겨 있어. 너와 그 모든 순간을 추억하는 게 좋아. 정말 많이 사랑해, 자기야.',
      ],
      imageAlt:'카페 테이블에 앉은 두 사람. 그녀는 커피를 마시며 그를 바라보고, 그는 손으로 입을 가린 채 속삭인다. 위에는 스파다이나 로드의 Second Cup 사진이 있다.',
    },
  },
};
