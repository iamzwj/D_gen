import test from 'node:test'
import assert from 'node:assert/strict'
import { defaultAccentTheme, readAccentTheme } from '../src/accentThemes.js'

test('identity defaults map brand identities to their accent themes', () => {
  const yan = { id: 'yan', identity: 'yanxuanjia' }, pulin = { id: 'pulin', identity: 'pulin' }, other = { id: 'other', identity: 'marketing' }
  assert.equal(readAccentTheme(yan), 'green')
  assert.equal(readAccentTheme(pulin), 'orange')
  assert.equal(readAccentTheme(other), 'blue')
  assert.equal(readAccentTheme(null), 'blue')
  assert.equal(defaultAccentTheme('万科物业'), 'yellow')
  assert.equal(defaultAccentTheme('unknown'), 'blue')
})
