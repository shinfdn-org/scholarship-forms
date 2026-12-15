import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'

/**
 * Astro 6 はブラウザ向けのビルドを esnext のまま出し、書いた構文を古いブラウザ向けに下げない。
 * 読めない構文が 1 つでもあると、読み込みの時点でスクリプト全体が止まり、学校検索が動かなくなる。
 * 前から ?? と ?. を使っているので iOS 13.4 (Safari 13.1) 以上が要る。それより上げない
 * - 後読みの正規表現 (?<= / ?<!): iOS 16.4 から
 * - 論理代入 (||= / &&= / ??=): iOS 14 から
 */
const UNSUPPORTED = [
  { name: '後読みの正規表現', pattern: /\(\?<[=!]/ },
  { name: '論理代入', pattern: /(\|\||&&|\?\?)=/ },
]

test('src のブラウザで動くコードに、iOS 13.4 の Safari で読めない構文が無い', () => {
  const srcDir = new URL('.', import.meta.url).pathname
  const files = readdirSync(srcDir, { recursive: true, encoding: 'utf8' }).filter(
    (file) => /\.(ts|js|astro)$/.test(file) && !file.endsWith('.test.ts'),
  )
  const found = files.flatMap((file) => {
    const source = readFileSync(join(srcDir, file), 'utf8')
    return UNSUPPORTED.filter(({ pattern }) => pattern.test(source)).map(({ name }) => `${file}: ${name}`)
  })
  assert.deepEqual(found, [])
})
