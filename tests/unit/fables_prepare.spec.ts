import { test } from '@japa/runner'
import app from '@adonisjs/core/services/app'
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import FablesPrepare from '#commands/fables_prepare'

const SOURCE_FIXTURE = `PREFACE DU LIVRE

  [Illustration: LIVRE 1.]

  [Illustration]

  I

  LA CIGALE ET LA FOURMI.[1]


  La cigale, ayant chanté
    Tout l'été,
  Se trouva fort dépourvue
  Quand la bise fut venue.

  [1] Une note de bas de page.

  (_Une autre note._)

  II

  LE LOUP ET L'AGNEAU

  Le loup dit à l'agneau :

    Tu m'as troublé la soif ?

  Je ne puis pas.

  ÉPILOGUE

  Ceci ne doit pas être inclus.

  III.

  Ceci est du corps de la fable précédente.

  [Illustration]

  FIN DU LIVRE PREMIER.

  [Illustration: LIVRE 2.]

  IV

  LE CORBEAU ET LE RENARD

  Le corbeau et le renard vivaient ensemble.

  [Illustration]

  FIN DU LIVRE DEUXIÈME.

  ÉPITAPHE

  TABLE DES FABLES

  Ceci ne doit rien produire.
`

const EXPECTED_FABLE_1 = `LA CIGALE ET LA FOURMI.

La cigale, ayant chanté
  Tout l'été,
Se trouva fort dépourvue
Quand la bise fut venue.
`

const EXPECTED_FABLE_2 = `LE LOUP ET L'AGNEAU

Le loup dit à l'agneau :

  Tu m'as troublé la soif ?

Je ne puis pas.
`

const EXPECTED_FABLE_4 = `LE CORBEAU ET LE RENARD

Le corbeau et le renard vivaient ensemble.
`

function makeTempDataDir(source: string | null): string {
  const dir = mkdtempSync(join(tmpdir(), 'fables-prepare-'))
  if (source !== null) {
    writeFileSync(join(dir, 'pg56327.txt'), source, 'utf-8')
  }
  return dir
}

function patchMakePath(dir: string) {
  const original = app.makePath.bind(app)
  app.makePath = ((...paths: string[]) =>
    paths[0] === 'data' ? join(dir, ...paths.slice(1)) : original(...paths)) as typeof app.makePath
  return () => {
    app.makePath = original
  }
}

function runCommand() {
  const ui = {
    logger: {
      info() {},
      success() {},
      error() {},
    },
  }
  const command = new FablesPrepare(app, null as never, null as never, ui as never, null as never)
  return command.run()
}

test.group('fables:prepare', (group) => {
  let tempDir: string
  let restore: () => void

  group.each.setup(() => {
    tempDir = makeTempDataDir(SOURCE_FIXTURE)
    restore = patchMakePath(tempDir)
    return () => {
      restore()
      rmSync(tempDir, { recursive: true, force: true })
    }
  })

  test('extracts one file per fable with slugified names', async ({ assert }) => {
    await runCommand()

    const outputDir = join(tempDir, 'fables')
    const files = readdirSync(outputDir).sort()

    assert.deepEqual(files, [
      'livre-01-fable-01-la-cigale-et-la-fourmi.txt',
      'livre-01-fable-02-le-loup-et-l-agneau.txt',
      'livre-02-fable-04-le-corbeau-et-le-renard.txt',
    ])
  })

  test('writes title, cleaned body and strips footnotes', async ({ assert }) => {
    await runCommand()

    const outputDir = join(tempDir, 'fables')

    assert.equal(
      readFileSync(join(outputDir, 'livre-01-fable-01-la-cigale-et-la-fourmi.txt'), 'utf-8'),
      EXPECTED_FABLE_1
    )
    assert.equal(
      readFileSync(join(outputDir, 'livre-01-fable-02-le-loup-et-l-agneau.txt'), 'utf-8'),
      EXPECTED_FABLE_2
    )
    assert.equal(
      readFileSync(join(outputDir, 'livre-02-fable-04-le-corbeau-et-le-renard.txt'), 'utf-8'),
      EXPECTED_FABLE_4
    )
  })

  test('clears the output directory before extracting', async ({ assert }) => {
    const outputDir = join(tempDir, 'fables')

    // create stale output via a first successful run
    writeFileSync(join(tempDir, 'pg56327.txt'), SOURCE_FIXTURE, 'utf-8')
    await runCommand()
    assert.isTrue(existsSync(join(outputDir, 'livre-01-fable-01-la-cigale-et-la-fourmi.txt')))

    writeFileSync(join(tempDir, 'pg56327.txt'), 'no fables here', 'utf-8')
    await runCommand()

    assert.deepEqual(readdirSync(outputDir), [])
  })

  test('logs an error and writes nothing when the source file is missing', async ({ assert }) => {
    rmSync(join(tempDir, 'pg56327.txt'))

    await runCommand()

    assert.deepEqual(readdirSync(join(tempDir, 'fables')), [])
  })
})
