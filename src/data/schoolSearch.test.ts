import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { describe, test } from 'node:test'
import {
  buildSearchIndex,
  normalizeForSearch,
  OLD_TO_NEW_KANJI,
  type SchoolData,
  searchSchools,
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
    for (const { school, type, pref, searchName } of index) {
      const key = `${type}/${pref}/${searchName}`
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
