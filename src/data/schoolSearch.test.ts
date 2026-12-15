import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { describe, test } from 'node:test'
import {
  buildSearchIndex,
  normalizeForSearch,
  OLD_TO_NEW_KANJI,
  type SchoolData,
  searchSchools,
  suggestionLabel,
} from './schoolSearch.ts'

const schoolData: SchoolData = JSON.parse(
  readFileSync(new URL('../../public/data/school.json', import.meta.url), 'utf8'),
)
const index = buildSearchIndex(schoolData)
const names = (keyword: string) => searchSchools(index, keyword).map((s) => s.name)

/** 常用漢字表の旧字体と、学校名に使われる異体字。一覧を入れ替えたときに、変換表に無い字が出てきたら気付けるように */
const KNOWN_OLD_FORMS = [
  ...'亞惡壓圍醫爲壹飮隱營榮衞驛圓鹽應歐毆櫻奧橫溫價假會繪擴覺學樂渴卷陷寬關觀氣歸僞戲犧舊據擧峽狹曉區驅勳徑莖惠經繼溪輕鷄藝缺儉劍圈檢權獻縣險顯驗嚴效廣恆鑛號國濟碎齋劑雜參慘棧蠶贊殘絲齒兒辭濕實舍寫釋壽收從澁獸縱肅處緖敍將稱涉燒獎條狀乘淨剩疊孃讓釀觸囑眞寢愼盡圖粹醉隨髓數樞聲靜齊攝竊專戰淺潛纖踐錢禪雙壯搜插爭總聰莊裝騷增藏臟卽屬續墮體對帶滯臺瀧擇澤單擔膽團彈斷癡遲晝蟲鑄廳聽敕鎭遞鐵轉點傳黨盜燈當鬭德獨讀屆繩貳惱腦霸廢拜賣麥發髮拔蠻祕濱甁拂佛竝變邊辨辯瓣舖步穗寶豐沒飜萬滿默餠歷戀爐勞廊樓錄灣龍髙﨑嵜濵邉嶋嶌冨舘',
]

describe('normalizeForSearch', () => {
  test('英字の全角・半角と大文字・小文字、空白と「・」の有無をそろえる', () => {
    assert.equal(normalizeForSearch('ＡＢＣ　ｄ・e f'), 'abcdef')
  })

  test('ひらがなをカタカナに、「ケ」「ヶ」「ガ」「が」を 1 つにそろえる', () => {
    assert.equal(normalizeForSearch('桜が丘'), normalizeForSearch('桜ヶ丘'))
    assert.equal(normalizeForSearch('七里ガ浜'), normalizeForSearch('七里ケ浜'))
    assert.equal(normalizeForSearch('山の手'), normalizeForSearch('山ノ手'))
  })

  test('途中から入力しても、学校名と同じ形になる', () => {
    assert.ok(normalizeForSearch('福島県立磐城桜が丘高等学校').includes(normalizeForSearch('が丘')))
    assert.ok(normalizeForSearch('茨城県立竜ヶ崎第一高等学校').includes(normalizeForSearch('ケ崎')))
  })
})

describe('searchSchools (令和 8 年の一覧)', () => {
  const cases: [string, string][] = [
    ['N高', 'Ｎ高等学校'],
    ['n高', 'Ｎ高等学校'],
    ['Ｎ高', 'Ｎ高等学校'],
    ['NHK', 'ＮＨＫ学園高等学校'],
    ['ecc', 'ＥＣＣ学園高等学校'],
    ['FC今治', 'ＦＣ今治高等学校明徳校'],
    ['キャリアI', '福岡キャリアｉ高等学校'],
    ['わせがくpure', 'わせがくPURE高等学校'],
    ['竜ケ崎', '茨城県立竜ヶ崎第一高等学校'],
    ['龍ヶ崎', '茨城県立竜ヶ崎第一高等学校'],
    ['竜ケ崎', '愛国学園大学附属龍ケ崎高等学校'],
    ['七里ヶ浜', '神奈川県立七里ガ浜高等学校'],
    ['桜ケ丘', '福島県立磐城桜が丘高等学校'],
    ['慶応', '慶應義塾高等学校'],
    ['国学院', '國學院高等学校'],
    ['四条畷', '大阪府立四條畷高等学校'],
    ['ラサール', 'ラ・サール高等学校'],
    ['篠の井', '長野県篠ノ井高等学校'],
    ['南伊勢高等学校南勢', '三重県立南伊勢高等学校　南勢校舎'],
    ['伊達高校', '北海道伊達開来高等学校'],
  ]
  for (const [keyword, expected] of cases) {
    test(`「${keyword}」で「${expected}」が見つかる`, () => {
      assert.ok(names(keyword).includes(expected), names(keyword).join(' / '))
    })
  }

  test('以前の名前で見つかったときは、その名前を返す', () => {
    const result = searchSchools(index, '伊達高').find((s) => s.name === '北海道伊達開来高等学校')
    assert.equal(result?.matchedFormerName, '北海道伊達高等学校')
  })

  test('そろえると空になる入力では、全校を返さない', () => {
    assert.deepEqual(searchSchools(index, '・'), [])
    assert.deepEqual(searchSchools(index, ' 　・ '), [])
  })
})

/** 2025〜2026 年に財団へ届いた「学校名が見つからない」問い合わせの入力 (yuri さんのまとめ、2026-12-15) */
describe('問い合わせの入力', () => {
  const exact: [string, string[]][] = [
    ['徳島県 城北高校', ['徳島県立城北高等学校']],
    ['徳島県　城北高校', ['徳島県立城北高等学校']],
    ['沖縄県 N高等学校', ['Ｎ高等学校']],
    ['沖縄県　N高等学校', ['Ｎ高等学校']],
    ['角川ドワンゴ学園 N高等学校', ['Ｎ高等学校']],
    ['北海道 市立 札幌旭ヶ丘高等学校', ['市立札幌旭丘高等学校']],
    ['呉高専', ['呉工業高等専門学校']],
    ['池田校舎', ['大阪教育大学附属高等学校']],
    ['大阪教育大学附属高等学校池田校舎', ['大阪教育大学附属高等学校']],
    ['大阪教育大学附属高等学校　天王寺校舎', ['大阪教育大学附属高等学校']],
    ['大阪教育大学附属池田', ['大阪教育大学附属高等学校']],
    ['附属平野', ['大阪教育大学附属高等学校']],
  ]
  for (const [keyword, expected] of exact) {
    test(`「${keyword}」で「${expected.join('・')}」だけが、すべての語に当たって見つかる`, () => {
      const results = searchSchools(index, keyword)
      assert.deepEqual(
        results.map((s) => s.name),
        expected,
      )
      assert.ok(results.every((s) => s.matchedAllWords))
    })
  }

  test('「ヶ」を書く・書かないの違いは、入力の側でも学校名の側でも吸収する', () => {
    assert.ok(names('旭ヶ丘').includes('市立札幌旭丘高等学校'), names('旭ヶ丘').join(' / '))
    assert.ok(names('竜崎').includes('茨城県立竜ヶ崎第一高等学校'))
    assert.ok(names('桜丘').includes('福島県立磐城桜が丘高等学校'))
    assert.ok(names('ケ丘').includes('福島県立磐城桜が丘高等学校'))
  })

  test('別名で見つかったときは、候補に別名を添える。フォームに入る名前は正式名のまま', () => {
    const [ikeda] = searchSchools(index, '池田校舎')
    assert.equal(ikeda.matchedAlias, '池田校舎')
    assert.equal(suggestionLabel(ikeda), '大阪教育大学附属高等学校（池田校舎）')
    assert.equal(ikeda.name, '大阪教育大学附属高等学校')
    assert.equal(ikeda.code, 'D127110000016')

    assert.equal(searchSchools(index, '大阪教育大学附属池田高校')[0].matchedAlias, '池田校舎')
    assert.deepEqual(searchSchools(index, '角川ドワンゴ学園').map(suggestionLabel), [
      'Ｓ高等学校（角川ドワンゴ学園）',
      'Ｒ高校（角川ドワンゴ学園）',
      'Ｎ高等学校（角川ドワンゴ学園）',
    ])
    assert.deepEqual(
      searchSchools(index, '角川ドワンゴ学園N高').map((s) => s.name),
      ['Ｎ高等学校'],
    )
  })

  test('正式名で見つかったときは、別名を添えない', () => {
    const [n] = searchSchools(index, 'N高等学校')
    assert.equal(n.matchedAlias, undefined)
    assert.equal(suggestionLabel(n), 'Ｎ高等学校')
  })

  test('候補に添える名前は、当たった語の多い名前にする', () => {
    assert.equal(searchSchools(index, '校舎 池田')[0].matchedAlias, '池田校舎')
    assert.equal(searchSchools(index, '池田 校舎')[0].matchedAlias, '池田校舎')
    const tsuruoka = searchSchools(index, '鶴岡 北高校').find((s) => s.name === '山形県立致道館高等学校')
    assert.equal(tsuruoka?.matchedFormerName, '山形県立鶴岡北高等学校')
  })

  test('同じ名前の学校がほかの都道府県にあるときは、都道府県を添える', () => {
    assert.deepEqual(searchSchools(index, '開智高等学校').map(suggestionLabel), [
      '開智高等学校（埼玉県）',
      '開智高等学校（和歌山県）',
      '青翔開智高等学校',
    ])
    assert.ok(searchSchools(index, '開智未来').every((s) => !s.hasNamesakeElsewhere))
  })

  test('同じ都道府県の同じ名前 (創志学園高等学校の本校と分校) には、都道府県を添えない', () => {
    const soshi = searchSchools(index, '創志学園')
    assert.equal(soshi.length, 2)
    assert.ok(soshi.every((s) => suggestionLabel(s) === '創志学園高等学校'))
  })
})

describe('区切った入力', () => {
  test('読点・括弧・斜線でも区切る', () => {
    assert.deepEqual(names('徳島県、城北高校'), ['徳島県立城北高等学校'])
    assert.deepEqual(names('城北高校（徳島）'), ['徳島県立城北高等学校'])
    assert.deepEqual(names('開智高等学校（埼玉県）'), ['開智高等学校'])
  })

  test('都道府県の語は、「県」を外した形と「〇〇立」の形でも、所在の都道府県で当てる', () => {
    const okinawa = searchSchools(index, '沖縄 N高')
    assert.deepEqual(
      okinawa.map((s) => s.name),
      ['Ｎ高等学校'],
    )
    assert.ok(okinawa[0].matchedAllWords)
    const sapporo = searchSchools(index, '北海道立 札幌南高校')
    assert.deepEqual(
      sapporo.map((s) => s.name),
      ['北海道札幌南高等学校'],
    )
    assert.ok(sapporo[0].matchedAllWords)
  })

  test('都道府県の語は、ほかの都道府県名の中 (「東京都立」の「京都」) には当てない', () => {
    const results = searchSchools(index, '京都 工業')
    assert.ok(results.length > 0)
    assert.ok(
      results.every((s) => s.pref === '京都府'),
      results.map(suggestionLabel).join(' / '),
    )
  })

  test('「県立」「市立」などの設置者の語は、名前に無い学校 (宮城県・長野県・北海道の公立校) を落とさない', () => {
    assert.ok(names('県立 古川').includes('宮城県古川高等学校'), names('県立 古川').join(' / '))
    assert.ok(names('都立高校 西').slice(0, 20).includes('東京都立西高等学校'))
    assert.ok(searchSchools(index, '県立 白石').every((s) => s.matchedAllWords))
  })

  test('つなげて打ったときに見つかる学校は、区切って打っても先に並ぶ', () => {
    const first = (keyword: string) => searchSchools(index, keyword)[0]?.name
    assert.equal(first('静岡 高校'), '静岡県立静岡高等学校')
    assert.equal(first('東京 高校'), '東京高等学校')
    assert.equal(first('岩手 高校'), '岩手高等学校')
    assert.equal(first('北海 学園'), '北海学園札幌高等学校')
    assert.ok(names('福島 高校').slice(0, 20).includes('宮崎県立福島高等学校'))
  })

  test('すべての語に当たる学校があれば、それだけを出す', () => {
    const results = searchSchools(index, '沖縄県 N高等学校')
    assert.ok(results.every((s) => s.matchedAllWords))
  })

  test('当たる学校が無い語があれば、ほかの語に当たる学校を、当たる学校の少ない語の順に出す', () => {
    const results = searchSchools(index, 'N高等学校 横浜キャンパス')
    assert.deepEqual(
      results.map((s) => s.name),
      ['Ｎ高等学校'],
    )
    assert.equal(results[0].matchedAllWords, false)
    assert.equal(searchSchools(index, 'N高 横浜')[0].name, 'Ｎ高等学校')
    assert.equal(searchSchools(index, 'クラーク 札幌')[0].name, 'クラーク記念国際高等学校')
  })

  test('学校の種類・設置者・都道府県の語だけに当たる学校は出さない', () => {
    for (const word of ['高等学校', '高校', '学園', '学院', '高専', '中等教育学校', '中学', '附属', '付属', '通信制']) {
      assert.deepEqual(searchSchools(index, `xyz ${word}`), [], word)
    }
    assert.deepEqual(searchSchools(index, '清泉インターナショナル 高等学校'), [])
    assert.deepEqual(searchSchools(index, '徳島県 xyz'), [])
    assert.deepEqual(searchSchools(index, '北海道 県立 高校 xyz'), [])
    assert.deepEqual(searchSchools(index, '学校法人 xyz'), [])
  })

  test('学校の種類の語だけを入力したときは、今までどおりその語で探す', () => {
    const results = searchSchools(index, '高専')
    assert.equal(results.length, 58)
  })

  test('都道府県名だけを入力したときは、今までどおり名前で探す (その都道府県の学校を全部は出さない)', () => {
    const results = searchSchools(index, '北海道')
    assert.ok(results.length > 0)
    assert.ok(results.every((s) => normalizeForSearch(s.name).includes('北海道') || s.matchedFormerName))
  })

  test('都道府県名と同じ名前の学校は、その都道府県にあるだけの学校より先に並ぶ (「石川」で福島県立石川高等学校)', () => {
    const rank = (keyword: string, name: string) => names(keyword).indexOf(name)
    assert.equal(rank('石川', '福島県立石川高等学校'), 0)
    for (const [keyword, name] of [
      ['福岡', '岩手県立福岡高等学校'],
      ['福岡', '富山県立福岡高等学校'],
      ['福岡', '福岡県立福岡高等学校'],
      ['千葉', '千葉学園高等学校'],
      ['長野', '群馬県立長野原高等学校'],
      ['広島', '北海道北広島高等学校'],
    ]) {
      const found = rank(keyword, name)
      assert.ok(found >= 0 && found < 20, `${keyword} → ${name}: ${found}`)
    }
  })

  test('絞れる語が無い入力は、今までどおり入力どおりの名前の学校だけを出す (静岡県の高校や全国の都立高校を全部は出さない)', () => {
    assert.deepEqual(names('静岡 高校'), names('静岡高校'))
    assert.deepEqual(searchSchools(index, '都立高校'), [])
  })

  test('区切らずに打った入力は、その名前の学校があれば、それだけを出す (「広島高等学校」で広島県の高校を全部は出さない)', () => {
    for (const keyword of ['広島高等学校', '青森高等学校']) {
      const results = names(keyword)
      assert.ok(
        results.length > 0 && results.every((name) => name.includes(keyword)),
        `${keyword}: ${results.join(' / ')}`,
      )
    }
  })

  test('括弧だけの入力は、今までどおり括弧を含む名前で探す', () => {
    assert.ok(searchSchools(index, '（').length > 0)
  })

  test('学校の種類・都道府県の絞り込みは、当たる語の多い学校を選ぶ前に行う', () => {
    const results = searchSchools(index, '城北高校 東京都', { pref: '徳島県' })
    assert.deepEqual(
      results.map((s) => s.name),
      ['徳島県立城北高等学校'],
    )
    assert.equal(results[0].matchedAllWords, false)
    assert.deepEqual(
      searchSchools(index, '開智', { type: 'D2(中等)' }).map((s) => s.name),
      ['開智望中等教育学校', '開智所沢中等教育学校'],
    )
  })
})

describe('一覧 (public/data/school.json) との突き合わせ', () => {
  test('旧字体・異体字は、どれも変換表にある', () => {
    const used = new Set(index.flatMap((s) => [...s.school.name, ...(s.school.formerNames ?? []).join('')]))
    const missing = KNOWN_OLD_FORMS.filter((c) => used.has(c) && !(c in OLD_TO_NEW_KANJI))
    assert.deepEqual(missing, [])
  })

  test('そろえたことで、同じ種類・都道府県の別の学校が同じ名前にならない', () => {
    const seen = new Map<string, string>()
    const collisions: string[] = []
    for (const { school, type, pref, variants } of index) {
      const key = `${type}/${pref}/${variants[0].full}`
      const other = seen.get(key)
      // 創志学園高等学校 (岡山県) の本校と分校は、一覧の時点で同じ名前
      if (other !== undefined && other !== school.name) {
        collisions.push(`${other} = ${school.name}`)
      }
      seen.set(key, school.name)
    }
    assert.deepEqual(collisions, [])
  })
})
