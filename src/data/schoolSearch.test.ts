import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { describe, test } from 'node:test'
import {
  buildSearchIndex,
  findSchools,
  normalizeForSearch,
  OLD_TO_NEW_KANJI,
  type SchoolData,
  searchHints,
  searchSchools,
  suggestionLabel,
  suggestionNotes,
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
    assert.ok(searchSchools(index, '角川ドワンゴ学園').every((s) => s.fieldName === s.name))
    assert.deepEqual(searchSchools(index, '角川ドワンゴ学園').map(suggestionLabel), [
      'Ｓ高等学校（角川ドワンゴ学園）',
      'Ｒ高等学校（角川ドワンゴ学園）',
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

  test('同じ都道府県に同名の学校が複数あっても、都道府県を添えない', () => {
    const name = 'あおぞら学園高等学校'
    const local = buildSearchIndex({
      'D1(高校)': {
        岡山県: [
          { name, code: 'A' },
          { name, code: 'B' },
        ],
      },
    })
    assert.deepEqual(searchSchools(local, 'あおぞら学園').map(suggestionLabel), [name, name])
  })

  test('創志学園高等学校は本校だけを候補に出す', () => {
    assert.deepEqual(
      searchSchools(index, '創志学園').map((s) => [suggestionLabel(s), s.code]),
      [['創志学園高等学校', 'D133310000050']],
    )
  })

  test('麴町と麹町のどちらで検索しても、学校名の先頭が欠けない', () => {
    for (const word of ['麴町学園', '麹町学園']) {
      const [hit] = searchSchools(index, word)
      assert.equal(hit.fieldName, '麴町学園女子高等学校')
      assert.equal(hit.code, 'D113310100062')
    }
  })

  test('令和 8 年の暫定版と確定版のどちらの校名でも、確定版の校名と同じコードが入る', () => {
    for (const [oldName, name, code] of [
      ['聖霊女子短期大学付属高等学校', '聖霊学園高等学校', 'D105320159016'],
      ['Ｒ高校', 'Ｒ高等学校', 'D110310000146'],
      ['学校法人高岡第一学園高岡第一高等学校', '高岡第一高等学校', 'D116320256015'],
      ['叡明館（高等部）', '叡明館高等学校', 'D117321000011'],
      ['尾道市立広島県尾道南高等学校', '広島県尾道南高等学校', 'D134210000890'],
      ['比治山女子高等学校', '比治山学園高等学校', 'D134310000095'],
    ]) {
      for (const word of [oldName, name]) {
        const [hit] = searchSchools(index, word)
        assert.deepEqual([hit.fieldName, hit.code], [name, code], word)
      }
    }
  })
})

describe('校舎・部に分けて出す学校', () => {
  const labels = (keyword: string) => searchSchools(index, keyword).map(suggestionLabel)

  test('学校名だけで探しても、校舎・部ごとの候補が並ぶ', () => {
    assert.deepEqual(labels('南山').slice(0, 2), ['南山高等学校女子部', '南山高等学校男子部'])
    assert.deepEqual(labels('桐光'), ['桐光学園高等学校女子部', '桐光学園高等学校男子部'])
    assert.deepEqual(labels('久我山'), ['國學院大學久我山高等学校女子部', '國學院大學久我山高等学校男子部'])
    assert.deepEqual(labels('大阪教育大学附属'), [
      '大阪教育大学附属高等学校天王寺校舎',
      '大阪教育大学附属高等学校池田校舎',
      '大阪教育大学附属高等学校平野校舎',
    ])
  })

  test('学校名の欄には校舎・部の名前まで入り、学校コードは同じ', () => {
    for (const [keyword, fieldName, code] of [
      ['南山女子部', '南山高等学校女子部', 'D123310000169'],
      ['南山高校女子部', '南山高等学校女子部', 'D123310000169'],
      ['南山 男子部', '南山高等学校男子部', 'D123310000169'],
      ['桐光学園女子部', '桐光学園高等学校女子部', 'D114313000066'],
      ['国学院大学久我山高校 女子部', '國學院大學久我山高等学校女子部', 'D113311500048'],
      ['池田校舎', '大阪教育大学附属高等学校池田校舎', 'D127110000016'],
      ['校舎 池田', '大阪教育大学附属高等学校池田校舎', 'D127110000016'],
      ['大阪教育大学附属高校平野校舎', '大阪教育大学附属高等学校平野校舎', 'D127110000016'],
      ['大阪教育大学附属池田高校', '大阪教育大学附属高等学校池田校舎', 'D127110000016'],
    ]) {
      const results = searchSchools(index, keyword)
      assert.deepEqual(
        results.map((s) => [s.fieldName, s.code]),
        [[fieldName, code]],
        keyword,
      )
    }
  })

  test('分けない学校の欄には、正式名がそのまま入る', () => {
    const divided = new Set(index.filter((s) => s.division).map((s) => s.school.code))
    assert.equal(divided.size, 4)
    assert.ok(searchSchools(index, '高等学校').every((s) => divided.has(s.code) || s.fieldName === s.name))
  })
})

describe('そのままでは見つからない入力', () => {
  const first = (keyword: string) => findSchools(index, keyword).results[0]?.name

  test('表記の揺れが 2 つ重なっても見つかる', () => {
    assert.equal(first('筑波大学付属高校'), '筑波大学附属高等学校')
    assert.equal(first('大阪教育大付属高校'), '大阪教育大学附属高等学校')
    assert.equal(first('長野日大'), '長野日本大学高等学校')
  })

  test('中学・法人・設置者の付いた入力を整えて探す', () => {
    for (const [keyword, name] of [
      ['帝塚山学院中学校高等学校', '帝塚山学院高等学校'],
      ['神奈川学園中学・高等学校', '神奈川学園高等学校'],
      ['学校法人花巻東', '花巻東高等学校'],
      ['私立東京高等学校', '東京高等学校'],
      ['国立有明工業高等専門学校', '有明工業高等専門学校'],
      ['兵庫県立苦楽園', '兵庫県立西宮苦楽園高等学校'],
      ['宮城県立三桜', '宮城県仙台三桜高等学校'],
    ]) {
      const found = findSchools(index, keyword)
      assert.equal(found.results[0]?.name, name, keyword)
      assert.equal(found.match, 'exact', keyword)
    }
    assert.ok(findSchools(index, '広島市立五日市高校').results.some((s) => s.name === '広島県立五日市高等学校'))
  })

  test('字が違う・足りない入力では、近い名前の学校を出し、そう案内する', () => {
    for (const [keyword, name] of [
      ['印旛明成', '千葉県立印旛明誠高等学校'],
      ['仙台ニ華', '宮城県仙台二華高等学校'],
      ['佼成女子', '佼成学園女子高等学校'],
      ['国学院久我山', '國學院大學久我山高等学校'],
      ['日本大学附属藤沢高等学校', '日本大学藤沢高等学校'],
      ['熊本県立東陵高等学校', '熊本県立東稜高等学校'],
    ]) {
      const found = findSchools(index, keyword)
      assert.equal(found.match, 'near', keyword)
      assert.ok(
        found.results.some((s) => s.name === name),
        `${keyword}: ${found.results.map((s) => s.name).join(' / ')}`,
      )
      assert.match(searchHints(found, keyword).join(), /近い名前/)
    }
  })

  test('そのままの入力で見つかるときは、近い名前の学校を混ぜない', () => {
    for (const keyword of ['国立高校', '田園調布', '南山', '徳島県 城北高校']) {
      const found = findSchools(index, keyword)
      assert.equal(found.match, 'exact')
      assert.deepEqual(found.results, searchSchools(index, keyword))
      assert.deepEqual(searchHints(found, keyword), [])
    }
  })

  test('どの学校にも近くない入力では何も出さない。かなだけの入力には、漢字で入れるよう案内する', () => {
    for (const keyword of ['xyz 高等学校', 'ももやま', '徳島県 xyz', '学校法人 xyz']) {
      assert.deepEqual(findSchools(index, keyword).results, [], keyword)
    }
    assert.match(searchHints(findSchools(index, 'ももやま'), 'ももやま').join(), /漢字で/)
    assert.doesNotMatch(searchHints(findSchools(index, 'xyz'), 'xyz').join(), /漢字で/)
  })

  test('一覧に入れていない種類の学校の入力では、近い名前の別の学校を出さない', () => {
    for (const keyword of ['清泉インターナショナルスクール', '名古屋工学院専門学校', '大泉特別支援学校']) {
      assert.deepEqual(findSchools(index, keyword).results, [], keyword)
    }
    assert.equal(findSchools(index, '有明工業高等専門学校').match, 'exact')
  })

  test('絞り込みの中に無ければ、外の学校を都道府県付きで出す', () => {
    const found = findSchools(index, 'N高等学校', { pref: '東京都' })
    assert.ok(found.outsideFilter)
    assert.deepEqual(
      found.results.map((s) => suggestionNotes(s, found.outsideFilter)),
      [['沖縄県']],
    )
    assert.match(searchHints(found, 'N高等学校').join(), /選んだ学校の種類・都道府県には無い/)

    const inside = findSchools(index, '開智高等学校', { pref: '和歌山県' })
    assert.equal(inside.outsideFilter, false)
    assert.ok(inside.results.every((s) => s.pref === '和歌山県'))
  })

  test('1 語の入力と同じ名前の学校を先に並べる (「東」で、名前に「東」を含む 500 校より大阪府立東高等学校)', () => {
    assert.ok(names('東').slice(0, 20).includes('大阪府立東高等学校'))
    assert.ok(names('西').slice(0, 20).includes('東京都立西高等学校'))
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
    for (const { school, division, type, pref, variants } of index) {
      const key = `${type}/${pref}/${variants[0].full}/${division ?? ''}`
      const other = seen.get(key)
      // 元から同名の学校は、表記をそろえたために区別できなくなった例には含めない。
      if (other !== undefined && other !== school.name) {
        collisions.push(`${other} = ${school.name}`)
      }
      seen.set(key, school.name)
    }
    assert.deepEqual(collisions, [])
  })
})
