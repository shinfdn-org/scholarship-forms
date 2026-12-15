import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'

/**
 * Astro 6 はブラウザ向けのビルドを esnext のまま出し、書いた構文を古いブラウザ向けに下げない。
 * 応募者の iPhone には iOS 16.3 以前も残っていて、後読みの正規表現 (?<= / ?<!) があると読み込みの時点でスクリプト全体が止まる
 */
test('src のブラウザで動くコードに、後読みの正規表現が無い', () => {
  const srcDir = new URL('.', import.meta.url).pathname
  const files = readdirSync(srcDir, { recursive: true, encoding: 'utf8' }).filter(
    (file) => /\.(ts|js|astro)$/.test(file) && !file.endsWith('.test.ts'),
  )
  const found = files.filter((file) => /\(\?<[=!]/.test(readFileSync(join(srcDir, file), 'utf8')))
  assert.deepEqual(found, [])
})
