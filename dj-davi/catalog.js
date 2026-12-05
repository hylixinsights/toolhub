const initialRecords = [
  {
    "id": "yt-OZfgSnXRhZI",
    "video": "OZfgSnXRhZI",
    "title": "Homem Primata",
    "artist": "Titãs",
    "symbol": "🦴",
    "cover": "assets/capas/OZfgSnXRhZI.webp"
  },
  {
    "id": "yt-4V90AmXnguw",
    "video": "4V90AmXnguw",
    "title": "Thriller",
    "artist": "Michael Jackson",
    "symbol": "🌕",
    "cover": "assets/capas/4V90AmXnguw.webp"
  },
  {
    "id": "yt-Zi_XLOBDo_Y",
    "video": "Zi_XLOBDo_Y",
    "title": "Billie Jean",
    "artist": "Michael Jackson",
    "symbol": "👞",
    "cover": "assets/capas/Zi_XLOBDo_Y.webp"
  },
  {
    "id": "yt-oRdxUFDoQe0",
    "video": "oRdxUFDoQe0",
    "title": "Beat It",
    "artist": "Michael Jackson",
    "symbol": "🧥",
    "cover": "assets/capas/oRdxUFDoQe0.webp"
  },
  {
    "id": "yt-SW_iujvUAzQ",
    "video": "SW_iujvUAzQ",
    "title": "Gangnam Style",
    "artist": "PSY",
    "symbol": "🐴",
    "cover": "assets/capas/SW_iujvUAzQ.webp"
  },
  {
    "id": "yt-kJQP7kiw5Fk",
    "video": "kJQP7kiw5Fk",
    "title": "Despacito",
    "artist": "Luis Fonsi e Daddy Yankee",
    "symbol": "🎸",
    "cover": "assets/capas/kJQP7kiw5Fk.webp"
  },
  {
    "id": "yt-1__CAdTJ5JU",
    "video": "1__CAdTJ5JU",
    "title": "Dance Monkey",
    "artist": "Tones and I",
    "symbol": "🐵",
    "cover": "assets/capas/1__CAdTJ5JU.webp"
  },
  {
    "id": "yt-k85mRPqvMbE",
    "video": "k85mRPqvMbE",
    "title": "Axel F",
    "artist": "Crazy Frog",
    "symbol": "🐸",
    "cover": "assets/capas/k85mRPqvMbE.webp"
  },
  {
    "id": "yt-RkkGVgOqPuM",
    "video": "RkkGVgOqPuM",
    "title": "O Trem das Onze",
    "artist": "Adoniran Barbosa",
    "symbol": "🚂",
    "cover": "assets/capas/RkkGVgOqPuM.webp"
  },
  {
    "id": "yt-fY1HviUjWdY",
    "video": "fY1HviUjWdY",
    "title": "W/Brasil (Chama o Síndico)",
    "artist": "Jorge Ben Jor",
    "symbol": "☎️",
    "cover": "assets/capas/fY1HviUjWdY.webp"
  },
  {
    "id": "yt-4EoGIUvP_uA",
    "video": "4EoGIUvP_uA",
    "title": "Meu Pequeno Guaraná",
    "artist": "Guerreiras do K-Pop",
    "symbol": "🥤",
    "cover": "assets/capas/4EoGIUvP_uA.webp"
  },
  {
    "id": "yt-yebNIHKAC4A",
    "video": "yebNIHKAC4A",
    "title": "Golden",
    "artist": "KPop Demon Hunters",
    "symbol": "👑",
    "cover": "assets/capas/yebNIHKAC4A.webp"
  },
  {
    "id": "yt-WPKkifyJNDo",
    "video": "WPKkifyJNDo",
    "title": "Brilho",
    "artist": "Guerreiras do K-Pop",
    "symbol": "✨",
    "cover": "assets/capas/WPKkifyJNDo.webp"
  },
  {
    "id": "yt-X_zAL1LokKc",
    "video": "X_zAL1LokKc",
    "title": "O Som da Nossa Voz",
    "artist": "Guerreiras do K-Pop",
    "symbol": "🎤",
    "cover": "assets/capas/X_zAL1LokKc.webp"
  },
  {
    "id": "yt-9a56JsnfVSk",
    "video": "9a56JsnfVSk",
    "title": "Não Tem Perdão",
    "artist": "Guerreiras do K-Pop",
    "symbol": "⚔️",
    "cover": "assets/capas/9a56JsnfVSk.webp"
  },
  {
    "id": "yt-zeKCzmAKKP4",
    "video": "zeKCzmAKKP4",
    "title": "No Batidão (Slowed)",
    "artist": "",
    "symbol": "🥁",
    "cover": "assets/capas/zeKCzmAKKP4.webp"
  },
  {
    "id": "yt-kI4iRYEnaJA",
    "video": "kI4iRYEnaJA",
    "title": "No Descendo",
    "artist": "",
    "symbol": "🔊",
    "cover": "assets/capas/kI4iRYEnaJA.webp"
  },
  {
    "id": "yt-VTomN4hUUhM",
    "video": "VTomN4hUUhM",
    "title": "He-Man",
    "artist": "Trem da Alegria",
    "symbol": "🛡️",
    "cover": "assets/capas/VTomN4hUUhM.webp"
  },
  {
    "id": "yt-tN2h9r0cueI",
    "video": "tN2h9r0cueI",
    "title": "Thundercats",
    "artist": "Trem da Alegria",
    "symbol": "🐯",
    "cover": "assets/capas/tN2h9r0cueI.webp"
  },
  {
    "id": "yt-Why12zWA-Ts",
    "video": "Why12zWA-Ts",
    "title": "O Universo Precisa de Vocês",
    "artist": "Sandy e Junior",
    "symbol": "🚀",
    "cover": "assets/capas/Why12zWA-Ts.webp"
  },
  {
    "id": "yt-AHf82H_MCKU",
    "video": "AHf82H_MCKU",
    "title": "Daileon e Jaspion",
    "artist": "O Cara “Tussiu”",
    "symbol": "🤖",
    "cover": "assets/capas/AHf82H_MCKU.webp"
  }
];
