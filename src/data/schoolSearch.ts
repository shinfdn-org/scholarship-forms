export interface School {
  name: string
  code: string
  /** 校名の変更・統合の前の名前。選ぶと、今の学校名と学校コードが入る */
  formerNames?: string[]
}

export interface SchoolData {
  [schoolType: string]: {
    [prefecture: string]: School[]
  }
}

export interface SearchResult extends School {
  type: string
  pref: string
  /** 今の名前ではなく、以前の名前で見つかったときの、その名前 */
  matchedFormerName?: string
}

export interface IndexedSchool {
  school: School
  type: string
  pref: string
  searchName: string
  searchFormerNames: string[]
}

/** 表記揺れの同義語辞書（双方向でマッチ） */
const SYNONYMS: [string, string][] = [
  ['高校', '高等学校'],
  ['中学', '中学校'],
  ['高専', '高等専門学校'],
  ['付属', '附属'],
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

function expandKeywords(keyword: string): string[] {
  const keywords = [keyword]
  for (const [a, b] of SYNONYMS) {
    if (keyword.includes(a)) {
      keywords.push(keyword.replace(a, b))
    }
    if (keyword.includes(b)) {
      keywords.push(keyword.replace(b, a))
    }
  }
  return [...new Set(keywords)]
}

/** 一覧の読み込み時に 1 回だけ呼ぶ (入力のたびに 5,000 校余りを正規化し直さないため) */
export function buildSearchIndex(data: SchoolData): IndexedSchool[] {
  const index: IndexedSchool[] = []
  for (const [type, prefs] of Object.entries(data)) {
    for (const [pref, schools] of Object.entries(prefs)) {
      for (const school of schools) {
        index.push({
          school,
          type,
          pref,
          searchName: normalizeForSearch(school.name),
          searchFormerNames: (school.formerNames ?? []).map(normalizeForSearch),
        })
      }
    }
  }
  return index
}

/** 学校の種類・都道府県の絞り込みは、呼ぶ側で行う */
export function searchSchools(index: IndexedSchool[], keyword: string): SearchResult[] {
  const normalized = normalizeForSearch(keyword)
  if (!normalized) {
    return []
  }
  const keywords = expandKeywords(normalized)
  const matches = (name: string) => keywords.some((kw) => name.includes(kw))

  const results: SearchResult[] = []
  for (const { school, type, pref, searchName, searchFormerNames } of index) {
    if (matches(searchName)) {
      results.push({ ...school, type, pref })
      continue
    }
    const formerIndex = searchFormerNames.findIndex(matches)
    if (formerIndex >= 0) {
      results.push({ ...school, type, pref, matchedFormerName: school.formerNames?.[formerIndex] })
    }
  }
  return results
}
