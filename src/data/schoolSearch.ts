import { prefectures } from './prefectures.ts'

/** 正式名に無いが検索される名前 (scripts/src/aliases.csv)。校舎・部と違い、選んでも学校名の欄には入らない */
export interface SchoolAlias {
  /** 検索に使う名前 (「角川ドワンゴ学園」) */
  name: string
  /** 別名で見つかったときに、候補に添える名前 */
  label: string
}

/**
 * 学校コードは 1 つだが、本人たちは別の学校だと思っている校舎・部 (scripts/src/divisions.csv)。
 * 候補を分け、学校名の欄にも入れる。正式名だけが入ると、選んだ学校と違うと思われ、自由記述に流れるため (2026-12-15 に財団から)
 */
export interface SchoolDivision {
  /** 学校名の後ろに付ける名前 (「女子部」「池田校舎」) */
  name: string
  /** 校舎の地名を学校名の中に入れた呼び方 (「大阪教育大学附属池田高等学校」) */
  alias?: string
}

export interface School {
  name: string
  code: string
  /** 校名の変更・統合の前の名前。選ぶと、今の学校名と学校コードが入る */
  formerNames?: string[]
  aliases?: SchoolAlias[]
  divisions?: SchoolDivision[]
}

export interface SchoolData {
  [schoolType: string]: {
    [prefecture: string]: School[]
  }
}

export interface SearchFilter {
  type?: string
  pref?: string
}

export interface SearchResult extends School {
  type: string
  pref: string
  /** 校舎・部に分けた候補なら、その名前 */
  division?: string
  /** 学校名の欄に入れる名前 (正式名に、校舎・部の名前を付けたもの) */
  fieldName: string
  /** 今の名前ではなく、以前の名前で見つかったときの、その名前 */
  matchedFormerName?: string
  /** 別名で見つかったときに、候補に添える名前 */
  matchedAlias?: string
  /** ほかの都道府県に同じ名前の学校がある (開智高等学校が埼玉県と和歌山県にある、など) */
  hasNamesakeElsewhere: boolean
  /** 区切った語のすべてに当たったか。当たる学校が無いときは、当たる語の多い学校を出す */
  matchedAllWords: boolean
}

interface SearchText {
  full: string
  withoutKe: string
}

interface NameVariant extends SearchText {
  kind: 'name' | 'alias' | 'former'
  /** 候補に添える、元の字のままの名前 */
  label: string
  /**
   * 頭の「東京都立」「東京都」などを除いた形。都道府県の語はこちらで当てる
   * (「京都 工業」の「京都」が「東京都立中野工業」の中に当たらないように)
   */
  withoutOwnPrefecture: SearchText
}

export interface IndexedSchool {
  school: School
  division?: string
  type: string
  pref: string
  /** 今の名前 → 別名 → 以前の名前の順。当たった語の数が同じなら、前のものを候補に添える */
  variants: NameVariant[]
  /** 都道府県・設置者・種類を除いた名前 (「大阪府立東高等学校」の「東」) */
  bareName: string
  hasNamesakeElsewhere: boolean
}

/** 表記揺れの同義語辞書（双方向でマッチ） */
const SYNONYMS: [string, string][] = [
  ['高校', '高等学校'],
  ['中学', '中学校'],
  ['高専', '高等専門学校'],
  ['付属', '附属'],
  ['大附属', '大学附属'],
  ['大付属', '大学付属'],
  ['日大', '日本大学'],
]

/**
 * 学校コード一覧 (文部科学省) は正式名の字 (國學院・慶應・智辯 など) のまま載っていて、新字体で入力すると見つからなかった。
 * 令和 8 年の版に出てくる字に、入力されそうな字を足した。一覧を入れ替えたら、新しく出てくる字が無いかをテストで見る
 */
export const OLD_TO_NEW_KANJI: Record<string, string> = {
  應: '応',
  櫻: '桜',
  學: '学',
  溪: '渓',
  藝: '芸',
  廣: '広',
  國: '国',
  舍: '舎',
  條: '条',
  雙: '双',
  瀧: '滝',
  澤: '沢',
  燈: '灯',
  獨: '独',
  繩: '縄',
  辯: '弁',
  龍: '竜',
  﨑: '崎',
  嵜: '崎',
  冨: '富',
  舘: '館',
  髙: '高',
  濱: '浜',
  濵: '浜',
  邊: '辺',
  邉: '辺',
  齋: '斎',
  齊: '斉',
  嶋: '島',
  嶌: '島',
  德: '徳',
  惠: '恵',
  榮: '栄',
  實: '実',
  眞: '真',
  澁: '渋',
}

/** 検索語と学校名を、比べる前に同じ形へそろえる。表示する名前と、フォームに入る値には使わない */
export function normalizeForSearch(text: string): string {
  return (
    text
      // 一覧の英字は全角 (Ｎ高等学校・ＮＨＫ学園)、入力は半角が多い
      .normalize('NFKC')
      .toLowerCase()
      .replace(/[\s・·]/g, '')
      .replace(/./gu, (c) => OLD_TO_NEW_KANJI[c] ?? c)
      // 「山の手」と「篠ノ井」、「二ツ井」と「二つ井」のように、学校ごとに書き分けが違う
      .replace(/[ぁ-ゖ]/g, (c) => String.fromCharCode(c.charCodeAt(0) + 0x60))
      // 地名の「ケ」「ヶ」「ガ」(「が」) も同じ (竜ヶ崎・越ケ谷・七里ガ浜・桜が丘)。
      // 前の字が漢字のときだけそろえると、「が丘」のように途中から入力したときにそろわないので、どこでもそろえる
      .replace(/[ケヶガ]/g, 'ケ')
  )
}

/** 「大阪教育大学付属高校」のように 2 つ以上の揺れが重なる入力があるので、言い換えた形をさらに言い換える */
function expandKeywords(keyword: string): string[] {
  let keywords = [keyword]
  for (const [a, b] of SYNONYMS) {
    keywords = [...new Set(keywords.flatMap((k) => [k, k.replace(a, b), k.replace(b, a)]))]
  }
  return keywords
}

/**
 * 「旭ヶ丘」と「旭丘」のように、同じ地名でも学校によって「ヶ」を書かないことがある。
 * 前の字を後読みにせず取り込んで戻すのは、iOS 16.3 以前の Safari が後読みを構文エラーにするため (src/browserSupport.test.ts)
 */
const KE_BETWEEN_KANJI = /([\u3005\u3400-\u9fff])ケ(?=[\u3005\u3400-\u9fff])/g

function toSearchText(normalized: string): SearchText {
  return { full: normalized, withoutKe: normalized.replace(KE_BETWEEN_KANJI, '$1') }
}

const KOSEN = normalizeForSearch('高等専門学校')

/** 当たる順に並べた語の切れ目。切れ目の間には、ほかの字が入ってよい */
interface Pattern {
  full: string[]
  withoutKe: string[]
}

function toPatterns(word: string): Pattern[] {
  return expandKeywords(word).map((keyword) => {
    const at = keyword.indexOf(KOSEN)
    // 「呉高専」の「呉」と「高等専門学校」の間には、正式名では「工業」「商船」などが入る
    const segments = at > 0 ? [keyword.slice(0, at), keyword.slice(at)] : [keyword]
    return { full: segments, withoutKe: segments.map((segment) => toSearchText(segment).withoutKe) }
  })
}

function containsInOrder(text: string, segments: string[]): boolean {
  let from = 0
  for (const segment of segments) {
    const at = text.indexOf(segment, from)
    if (at < 0) {
      return false
    }
    from = at + segment.length
  }
  return true
}

function textMatches(text: SearchText, patterns: Pattern[]): boolean {
  return patterns.some((p) => containsInOrder(text.full, p.full) || containsInOrder(text.withoutKe, p.withoutKe))
}

/**
 * 設置者だけの語。北海道・宮城県・長野県の公立校は名前に「立」が無く (「宮城県古川高等学校」)、
 * 名前に無いことで落とすと、目当ての学校が消えて別の県の学校だけが残る。ほかの語があるときは、並べる順にだけ使う
 */
const SETTER_WORD = new RegExp(`^(?:[都道府県市区町村国公私]立|${normalizeForSearch('学校法人')})$`)

/** 学校の種類・課程・校舎だけの語。名前に入っていれば数えるが、これだけが当たった学校は候補にしない */
const TYPE_WORDS = [
  '高等専門学校',
  '中等教育学校',
  '高等学校',
  '中学校',
  '高校',
  '中学',
  '高専',
  '学校',
  '学園',
  '学院',
  '附属',
  '付属',
  '広域通信制',
  '通信制',
  '定時制',
  '全日制',
  '本校',
  '分校',
  '校舎',
  'キャンパス',
].map(normalizeForSearch)

const prefectureFormsCache = new Map<string, Set<string>>()

/** 「徳島県 城北高校」の「徳島県」のように、都道府県だけの語は、学校の名前に無くても所在の都道府県で当てる */
function prefectureForms(pref: string): Set<string> {
  let forms = prefectureFormsCache.get(pref)
  if (!forms) {
    const names = [pref, `${pref}立`]
    // 「北海」は北海高等学校・北海学園などの名前なので、都道府県の語にしない
    if (pref !== '北海道') {
      names.push(pref.slice(0, -1))
    }
    forms = new Set(names.map(normalizeForSearch))
    prefectureFormsCache.set(pref, forms)
  }
  return forms
}

const PREFECTURE_WORDS = new Set(prefectures.flatMap((pref) => [...prefectureForms(pref)]))

/** 学校を絞れる語か。種類・設置者・都道府県の語だけで、全校や徳島県立の全校を候補に出さないため */
function narrowsDown(word: string): boolean {
  return !SETTER_WORD.test(word) && !TYPE_WORDS.includes(word) && !PREFECTURE_WORDS.has(word)
}

function stripOwnPrefecture(normalized: string, pref: string): string {
  const own = normalizeForSearch(pref)
  for (const prefix of [`${own}立`, own]) {
    if (normalized.startsWith(prefix)) {
      return normalized.slice(prefix.length)
    }
  }
  return normalized
}

const SETTER_PREFIX = /^.{0,6}?[都道府県市区町村]立/
const TYPE_SUFFIX = /(?:高等専門学校|中等教育学校|高等学校|高校|高専)$/

function toBareName(normalized: string, pref: string): string {
  return stripOwnPrefecture(normalized, pref).replace(SETTER_PREFIX, '').replace(TYPE_SUFFIX, '')
}

function nameVariants(school: School, pref: string, division?: SchoolDivision): NameVariant[] {
  const variant = (kind: NameVariant['kind'], label: string, text: string): NameVariant => {
    const normalized = normalizeForSearch(text)
    return {
      kind,
      label,
      ...toSearchText(normalized),
      withoutOwnPrefecture: toSearchText(stripOwnPrefecture(normalized, pref)),
    }
  }
  return [
    variant('name', school.name, school.name),
    ...(division
      ? [
          school.name + division.name,
          // 「南山女子部」のように「高等学校」を省いた呼び方
          school.name.replace(TYPE_SUFFIX, '') + division.name,
          ...(division.alias ? [division.alias] : []),
        ].map((name) => variant('name', school.name, name))
      : []),
    // 「角川ドワンゴ学園Ｎ高等学校」のように、正式名とつなげて入力されることもある
    ...(school.aliases ?? []).flatMap((alias) => [
      variant('alias', alias.label, school.name + alias.name),
      variant('alias', alias.label, alias.name + school.name),
    ]),
    ...(school.formerNames ?? []).map((name) => variant('former', name, name)),
  ]
}

/** 一覧の読み込み時に 1 回だけ呼ぶ (入力のたびに 5,000 校余りを正規化し直さないため) */
export function buildSearchIndex(data: SchoolData): IndexedSchool[] {
  const entries = Object.entries(data).flatMap(([type, prefs]) =>
    Object.entries(prefs).flatMap(([pref, schools]) =>
      schools.flatMap((school) =>
        (school.divisions ?? [undefined]).map((division) => ({
          school,
          division: division?.name,
          type,
          pref,
          variants: nameVariants(school, pref, division),
          bareName: toBareName(normalizeForSearch(school.name), pref),
        })),
      ),
    ),
  )
  const prefsByName = new Map<string, Set<string>>()
  for (const { pref, variants } of entries) {
    const prefs = prefsByName.get(variants[0].full) ?? new Set<string>()
    prefs.add(pref)
    prefsByName.set(variants[0].full, prefs)
  }
  return entries.map((entry) => ({
    ...entry,
    // 同じ都道府県の同じ名前 (創志学園高等学校の本校と分校) は、都道府県を添えても見分けられないので数えない
    hasNamesakeElsewhere: (prefsByName.get(entry.variants[0].full)?.size ?? 0) > 1,
  }))
}

/** 「都立高校」「徳島県立高校」のように、設置者・都道府県と種類をつなげた語は 2 つに分ける */
function splitCompound(word: string): string[] {
  for (const type of TYPE_WORDS) {
    const head = word.slice(0, -type.length)
    if (word.endsWith(type) && head && (SETTER_WORD.test(head) || PREFECTURE_WORDS.has(head))) {
      return [head, type]
    }
  }
  return [word]
}

/** 空白のほか、「徳島県、城北高校」「開智高等学校（埼玉県）」の読点・括弧・斜線でも区切る */
function typedWords(keyword: string): string[] {
  return keyword
    .normalize('NFKC')
    .split(/[\s、,/()「」『』]+/)
    .map(normalizeForSearch)
    .filter(Boolean)
}

interface Candidate {
  result: SearchResult
  order: number
  wholeMatch: boolean
  score: number
  anchored: boolean
  matchedWords: boolean[]
  /** 所在の都道府県でも名前でも当たらなかった都道府県の語の数 */
  prefectureMisses: number
  /** 都道府県・設置者・種類を除いた名前が、入力と同じか (「東」で大阪府立東高等学校) */
  isBareName: boolean
  /** 名前 (今の名前・別名・以前の名前) で当たった語の数 */
  nameHits: number
  setterHits: number
}

function matchesFilter(entry: IndexedSchool, filter: SearchFilter): boolean {
  return (!filter.type || entry.type === filter.type) && (!filter.pref || entry.pref === filter.pref)
}

function toResult(entry: IndexedSchool): Omit<SearchResult, 'matchedAllWords'> {
  const { school, division, type, pref, hasNamesakeElsewhere } = entry
  return { ...school, type, pref, division, fieldName: school.name + (division ?? ''), hasNamesakeElsewhere }
}

/**
 * 区切った語は、それぞれが今の名前・別名・以前の名前のどれかか、所在の都道府県に当たればよい。
 * 区切りを除いてつなげた入力にそのまま当たる学校 (変更前の検索で見つかった学校) は、必ず出して先に並べる
 */
export function searchSchools(index: IndexedSchool[], keyword: string, filter: SearchFilter = {}): SearchResult[] {
  const whole = normalizeForSearch(keyword)
  if (!whole) {
    return []
  }
  const typed = typedWords(keyword)
  // 「（」だけの入力は区切りしか残らないので、変更前と同じく入力のまま探す
  const words = typed.length > 0 ? [...new Set(typed.flatMap(splitCompound))] : [whole]
  const wholePatterns = toPatterns(whole)
  const hasNonSetter = words.some((word) => !SETTER_WORD.test(word))
  const scoredWords = hasNonSetter ? words.filter((word) => !SETTER_WORD.test(word)) : words
  const setterWords = hasNonSetter ? words.filter((word) => SETTER_WORD.test(word)) : []
  const patterns = scoredWords.map(toPatterns)
  const bareKeyword = typed.length === 1 ? typed[0].replace(TYPE_SUFFIX, '') : ''

  const candidates: Candidate[] = []
  const wordHitCounts = scoredWords.map(() => 0)
  index.forEach((entry, order) => {
    if (!matchesFilter(entry, filter)) {
      return
    }
    const { pref, variants, bareName } = entry
    const variantHits = variants.map((v) => (textMatches(v, wholePatterns) ? scoredWords.length + 1 : 0))
    const wholeMatch = variantHits.some((hits) => hits > 0)
    let score = 0
    let anchored = false
    let prefectureMisses = 0
    let nameHits = 0
    const matchedWords = scoredWords.map((word, i) => {
      const isPrefectureWord = PREFECTURE_WORDS.has(word)
      let byName = false
      variants.forEach((v, j) => {
        if (textMatches(isPrefectureWord ? v.withoutOwnPrefecture : v, patterns[i])) {
          variantHits[j]++
          byName = true
        }
      })
      const byLocation = isPrefectureWord && prefectureForms(pref).has(word)
      // 名前で当たったときは外れに数えない。「石川」で福島県立石川高等学校を、石川県にあるだけの学校の後ろに回さないため
      if (isPrefectureWord && !byLocation && !byName) {
        prefectureMisses++
      }
      if (byName) {
        nameHits++
        // 「静岡 高校」「都立高校」のように絞れる語が無い入力は、変更前と同じく入力どおりの名前の学校 (wholeMatch) だけを出す
        anchored = anchored || narrowsDown(word)
      }
      if (byName || byLocation) {
        score++
        wordHitCounts[i]++
        return true
      }
      return false
    })
    if (!wholeMatch && !anchored) {
      return
    }
    // 当たった語の多い名前を添える (「鶴岡 北高校」なら、以前の名前の鶴岡南ではなく鶴岡北)
    const best = variants[variantHits.indexOf(Math.max(...variantHits))]
    candidates.push({
      result: {
        ...toResult(entry),
        matchedFormerName: best.kind === 'former' ? best.label : undefined,
        matchedAlias: best.kind === 'alias' ? best.label : undefined,
        matchedAllWords: wholeMatch || score === scoredWords.length,
      },
      order,
      wholeMatch,
      score: wholeMatch ? scoredWords.length : score,
      anchored,
      matchedWords,
      prefectureMisses,
      isBareName: bareKeyword !== '' && bareName === bareKeyword,
      nameHits,
      setterHits: setterWords.filter((word) => variants[0].full.includes(word)).length,
    })
  })

  const bestScore = Math.max(0, ...candidates.map((c) => c.score))
  // 区切らずに打った「広島高等学校」は、その名前の学校を探している。広島県の高校を全部は後ろに並べない
  const wholeOnly = typed.length <= 1 && candidates.some((c) => c.wholeMatch)
  // 当たる学校の少ない語に当たった学校を先に出す (「N高 横浜」で、横浜の 39 校より Ｎ高等学校を先に)
  const rarity = (c: Candidate) =>
    Math.min(
      ...scoredWords.map((word, i) =>
        c.matchedWords[i] && narrowsDown(word) ? wordHitCounts[i] : Number.POSITIVE_INFINITY,
      ),
    )
  return candidates
    .filter((c) => c.wholeMatch || (!wholeOnly && c.score === bestScore))
    .map((c) => ({
      c,
      keys: [
        c.wholeMatch ? 0 : 1,
        c.prefectureMisses,
        c.isBareName ? 0 : 1,
        -c.nameHits,
        rarity(c),
        -c.setterHits,
        c.order,
      ],
    }))
    .sort((a, b) => {
      for (let i = 0; i < a.keys.length; i++) {
        if (a.keys[i] !== b.keys[i]) {
          return a.keys[i] - b.keys[i]
        }
      }
      return 0
    })
    .map(({ c }) => c.result)
}

/**
 * そのままでは見つからない入力の、探し直す形。昨年度に「自分の学校が見つからない」を選んだ人の入力から。
 * 正式名に「中学」「私立」などが入る学校もあるので、そのままの入力で見つかるときは使わない
 */
function rewrittenKeywords(keyword: string): string[] {
  const tidied = keyword
    .normalize('NFKC')
    .trim()
    // 「桜丘中学・高等学校」「帝塚山学院中学校高等学校」
    .replace(/中学校?[・/\s]*(?=高等学校|高校)/, '')
    .replace(/^(?:学校法人|国立大学法人)\s*/, '')
    .replace(/^(?:私立|国立|公立)\s*/, '')
  const rewritten = [tidied]
  // 「兵庫県立苦楽園」(兵庫県立西宮苦楽園高等学校)、「群馬県県立高崎女子高校」
  const pref = prefectures.find((p) => tidied.startsWith(p))
  if (pref) {
    rewritten.push(`${pref} ${tidied.slice(pref.length).replace(/^[都道府県]?立/, '')}`)
  } else {
    // 「広島市立五日市高校」(広島県立五日市高等学校) のような、設置者の思い違い。都道府県名があるときに外すと、
    // 「熊本県立東陵」(熊本県立東稜高等学校) でほかの県の東陵高等学校だけが出て、近い名前の学校を探さなくなる
    rewritten.push(tidied.replace(/^.{1,6}?[市区町村]立/, ''))
  }
  return [...new Set(rewritten)].filter((k) => k.trim() && k !== keyword)
}

const NEAR_IGNORED_WORDS = new RegExp(
  ['附属', '付属', '学園', '学院', '中学校', '中学'].map(normalizeForSearch).join('|'),
  'g',
)

/** 近さを比べるための、学校を見分ける字だけの形 (「日本大学附属藤沢高等学校」→「日本大藤沢」) */
function toCore(normalized: string, pref?: string): string {
  return (pref ? stripOwnPrefecture(normalized, pref) : normalized)
    .replace(SETTER_PREFIX, '')
    .replace(/^(?:学校法人|私立|国立)/, '')
    .replace(/(?:高等専門学校|中等教育学校|高等学校|高校|高専).*$/, '')
    .replace(NEAR_IGNORED_WORDS, '')
    .replace(/大学/g, '大')
}

const nearCoresCache = new WeakMap<IndexedSchool, string[]>()

function nearCores(entry: IndexedSchool): string[] {
  let cores = nearCoresCache.get(entry)
  if (!cores) {
    cores = [...new Set(entry.variants.map((v) => toCore(v.full, entry.pref)))]
    nearCoresCache.set(entry, cores)
  }
  return cores
}

/** 順番どおりに共通する字の数 (最長共通部分列)。字の抜け・余分・打ち間違いのどれでも、残りの字が数えられる */
function commonLength(a: string, b: string): number {
  const lengths = new Array<number>(b.length + 1).fill(0)
  for (const c of a) {
    let diagonal = 0
    for (let j = 1; j <= b.length; j++) {
      const above = lengths[j]
      lengths[j] = c === b[j - 1] ? diagonal + 1 : Math.max(above, lengths[j - 1])
      diagonal = above
    }
  }
  return lengths[b.length]
}

const MAX_NEAR_RESULTS = 10
/** 下げると関係の無い学校が並び、上げると「佼成女子」(佼成学園女子) などが出なくなる。scripts/tests の一覧で決めた */
const MIN_SIMILARITY = 0.6
/** 都道府県名も入力していれば学校が絞れるので、2 字のうち 1 字が違う名前 (「熊本県立東陵」で東稜) まで出す */
const MIN_SIMILARITY_IN_PREFECTURE = 0.5

/** 一覧に入れていない種類の学校。近い名前の別の学校を出すと、誤って選ばれる (「清泉インターナショナルスクール」で大阪金剛インターナショナル) */
const UNLISTED_TYPES = /スクール|支援学校|(?:^|[^等])専門学校/

/** 「印旛明成」(印旛明誠)、「仙台ニ華」(仙台二華) のような、字が違う・足りない入力に近い名前の学校 */
function searchNearSchools(index: IndexedSchool[], keyword: string, filter: SearchFilter): SearchResult[] {
  const normalized = normalizeForSearch(keyword)
  const typedPref = prefectures.find((pref) => normalized.startsWith(normalizeForSearch(pref)))
  const core = toCore(normalized, typedPref)
  if (core.length < 2 || UNLISTED_TYPES.test(normalized)) {
    return []
  }
  return index
    .filter((entry) => matchesFilter(entry, filter))
    .map((entry, order) => {
      const samePref = entry.pref === typedPref
      const similarity = Math.max(
        ...nearCores(entry).map((name) => {
          const common = commonLength(core, name)
          return common < (samePref ? 1 : 2) ? 0 : (2 * common) / (core.length + name.length)
        }),
      )
      return { entry, order, similarity, samePref }
    })
    .filter(({ similarity, samePref }) => similarity >= (samePref ? MIN_SIMILARITY_IN_PREFECTURE : MIN_SIMILARITY))
    .sort((a, b) => b.similarity - a.similarity || Number(b.samePref) - Number(a.samePref) || a.order - b.order)
    .slice(0, MAX_NEAR_RESULTS)
    .map(({ entry }) => ({ ...toResult(entry), matchedAllWords: false }))
}

export interface FoundSchools {
  results: SearchResult[]
  /** exact: 入力に当たる学校 / partial: 一部の語にだけ当たる学校 / near: 近い名前の学校 */
  match: 'exact' | 'partial' | 'near'
  /** 選んだ種類・都道府県には無く、その外で見つかった */
  outsideFilter: boolean
}

function findWithin(
  index: IndexedSchool[],
  keyword: string,
  filter: SearchFilter,
): Omit<FoundSchools, 'outsideFilter'> {
  const typed = searchSchools(index, keyword, filter)
  if (typed.some((s) => s.matchedAllWords)) {
    return { results: typed, match: 'exact' }
  }
  for (const rewritten of rewrittenKeywords(keyword)) {
    const results = searchSchools(index, rewritten, filter)
    if (results.some((s) => s.matchedAllWords)) {
      return { results, match: 'exact' }
    }
  }
  return typed.length > 0
    ? { results: typed, match: 'partial' }
    : { results: searchNearSchools(index, keyword, filter), match: 'near' }
}

/**
 * 画面から呼ぶ検索。入力に当たる学校が無ければ、入力を整えた形、近い名前の順に探す。
 * 絞り込みの中に無ければ外も探す。住んでいる都道府県を選ぶと、県外の学校や通信制 (N高等学校は沖縄県) が消えるため
 */
export function findSchools(index: IndexedSchool[], keyword: string, filter: SearchFilter = {}): FoundSchools {
  const inside = { ...findWithin(index, keyword, filter), outsideFilter: false }
  if ((!filter.type && !filter.pref) || (inside.match === 'exact' && inside.results.length > 0)) {
    return inside
  }
  const anywhere = findWithin(index, keyword, {})
  const outside = anywhere.results.length > 0 && (anywhere.match === 'exact' || inside.results.length === 0)
  return outside ? { ...anywhere, outsideFilter: true } : inside
}

/** 候補で正式名の後ろに括弧で添える名前 (別名・同じ名前の学校の都道府県)。フォームに入る学校名 (fieldName) には付けない */
export function suggestionNotes(result: SearchResult, outsideFilter = false): string[] {
  const showsPref = result.hasNamesakeElsewhere || outsideFilter
  return [result.matchedAlias, showsPref ? result.pref : undefined].filter((note): note is string => Boolean(note))
}

/** 候補の上に出す案内。入力や絞り込みのとおりではない学校を、探している学校と取り違えないように */
export function searchHints({ results, match, outsideFilter }: FoundSchools, keyword: string): string[] {
  if (results.length === 0) {
    const isKana = /^[ぁ-ゖァ-ヺー\s]+$/.test(keyword.normalize('NFKC'))
    return [`該当する学校が見つかりませんでした${isKana ? '。漢字で入力してください' : ''}`]
  }
  const hints: string[] = []
  if (outsideFilter) {
    hints.push('選んだ学校の種類・都道府県には無いため、ほかの学校を表示しています')
  }
  if (match === 'partial') {
    hints.push('一部の語にだけ当てはまる学校を表示しています')
  }
  if (match === 'near') {
    hints.push('入力どおりの学校が無いため、近い名前の学校を表示しています')
  }
  return hints
}

export function suggestionLabel(result: SearchResult): string {
  return (
    result.fieldName +
    suggestionNotes(result)
      .map((note) => `（${note}）`)
      .join('')
  )
}
