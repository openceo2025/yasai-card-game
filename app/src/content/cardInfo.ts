/**
 * Learning copy shown on card detail and in the field guide. Game rules live in src/game;
 * this file only holds short, friendly gardening notes (一般地の露地栽培の目安).
 */
export type CropNote = { days: string; hint: string; learn: string; season: string };

export const cropNotes: Record<string, CropNote> = {
  トマト: {
    days: "植え付けから約2か月",
    hint: "日当たりと風通しのよい場所へ。支柱を立て、わき芽は早めに摘もう。",
    learn: "ナス科は連作に弱い。同じ場所は3〜4年あけるのが目安。",
    season: "夏やさい",
  },
  トウモロコシ: {
    days: "種まきから約90日",
    hint: "1列より2列以上にまとめて植えると受粉しやすい。",
    learn: "ひげ（めしべ）の1本1本が、粒の1つ1つにつながっている。",
    season: "夏やさい",
  },
  エダマメ: {
    days: "種まきから約80日",
    hint: "花が咲くころの水切れに注意。さやがふくらんだら収穫。",
    learn: "マメ科の根には根粒菌がすみ、空気中の窒素を養分にかえる。",
    season: "夏やさい",
  },
  バジル: {
    days: "植え付けから約1か月",
    hint: "先端を摘むとわき芽がふえ、たくさん収穫できる。",
    learn: "トマトの近くに植えると、香りで虫を遠ざけるといわれる。",
    season: "夏のハーブ",
  },
  コマツナ: {
    days: "種まきから約30〜40日",
    hint: "暑さにも寒さにも強い。防虫ネットで虫から守ろう。",
    learn: "アブラナ科の葉物は育つのが早く、はじめての野菜づくりにぴったり。",
    season: "春と秋",
  },
  リーフレタス: {
    days: "植え付けから約30〜40日",
    hint: "外側の葉からかき取ると、長く収穫できる。",
    learn: "キク科。夏の強い日ざしと高温が苦手。",
    season: "春と秋",
  },
  カブ: {
    days: "種まきから約50日",
    hint: "間引きをして株の間をあけると、丸く育つ。",
    learn: "小カブは直径5cmほどが食べごろ。葉もおいしく食べられる。",
    season: "春と秋",
  },
  ダイコン: {
    days: "種まきから約60〜90日",
    hint: "土を深く耕し、石を取りのぞくとまっすぐ育つ。",
    learn: "根が2本に分かれる「また根」は、土の中の障害物が原因。",
    season: "春と秋",
  },
  ニンジン: {
    days: "種まきから約100〜120日",
    hint: "発芽するまで土を乾かさないのがコツ。",
    learn: "セリ科。種は光を好むので、土はうすくかける。",
    season: "春と夏まき",
  },
  ホウレンソウ: {
    days: "種まきから約30〜50日",
    hint: "酸性の土が苦手。石灰で土を整えてからまこう。",
    learn: "寒さに当たると、葉が甘くなる。",
    season: "冬〜春と秋",
  },
  キュウリ: {
    days: "植え付けから約1か月",
    hint: "つるをネットにからませ、水をたっぷり与えよう。",
    learn: "実の成長がとても速く、1日で数cm大きくなることも。",
    season: "夏やさい",
  },
  ナス: {
    days: "植え付けから約2か月",
    hint: "水と肥料が大好き。乾かさないように育てよう。",
    learn: "ナス科。トマトやピーマンと同じ場所で続けて育てない。",
    season: "夏〜秋やさい",
  },
  ピーマン: {
    days: "植え付けから約2か月",
    hint: "実をこまめにとると株が疲れず、長く収穫できる。",
    learn: "赤ピーマンは、緑のピーマンが完熟した姿。",
    season: "夏〜秋やさい",
  },
  スイカ: {
    days: "植え付けから約3か月",
    hint: "人工授粉をすると実がつきやすい。受粉した日を記録しよう。",
    learn: "つるの巻きひげが枯れてきたら、収穫の合図のひとつ。",
    season: "夏やさい",
  },
};

export const thingNotes: Record<string, { learn: string; category: string }> = {
  aphid: { learn: "新芽や葉のうらに集まり、汁を吸う小さな虫。てんとう虫が天敵。", category: "害虫" },
  cutworm: { learn: "夜に出てきて、植えたばかりの苗の根もとをかじるガの幼虫。", category: "害虫" },
  "el-nino": { learn: "太平洋の海面水温が高くなる現象。日本では冷夏や長雨になりやすい。", category: "異常気象" },
  "long-rain": { learn: "日照不足と湿気で病気が出やすくなる。水はけのよい畑づくりが大切。", category: "天気" },
  typhoon: { learn: "強い風で株が倒れることも。支柱やネットでしっかり固定しよう。", category: "天気" },
  ladybug: { learn: "アブラムシを食べてくれる、畑の頼もしい味方（天敵）。", category: "生きもの" },
  compost: { learn: "土をふかふかにして微生物をふやす。疲れた土を元気にする。", category: "土づくり" },
  tunnel: { learn: "ビニールや不織布のアーチで、寒さ・雨・虫から作物を守る。", category: "保護" },
  mulch: { learn: "株もとに敷くと、乾燥と泥はねを防いで病気を予防できる。", category: "保護" },
  "support-net": { learn: "つるや茎を支えて、風で倒れるのを防ぐ。日当たりもよくなる。", category: "支え" },
  "hand-pollination": { learn: "筆などで花粉をめしべにつけて、実をつきやすくする。", category: "受粉" },
  "spring-cover": { learn: "不織布を直接かけて、春先の寒さや虫から芽を守る。", category: "保護" },
  "autumn-cover": { learn: "目の細かいネットで、秋に多い葉物の害虫を防ぐ。", category: "防虫" },
};

/** Short rule summary for what a material does when played (mirrors applyGameMove in the engine). */
export const materialRule: Record<string, string> = {
  ladybug: "病害虫を取りのぞき、1か月保護（収穫値+1）",
  compost: "連作障害を1回なくす",
  tunnel: "2か月保護（収穫値+1・病害虫を1回防ぐ）",
  mulch: "2か月保護（収穫値+1・病害虫を1回防ぐ）",
  "support-net": "2か月保護（収穫値+1・病害虫を1回防ぐ）",
  "hand-pollination": "2か月保護（収穫値+1・病害虫を1回防ぐ）",
  "spring-cover": "2か月保護（収穫値+1・病害虫を1回防ぐ）",
  "autumn-cover": "2か月保護（収穫値+1・病害虫を1回防ぐ）",
};
