// Run with Node 18+: node tests/model.test.mjs
import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
const source = await fs.readFile(new URL('../assets/model.js', import.meta.url), 'utf8');
const { validateData, readState, writeState, selectResources, safeMaterialURL, labels } = await import('data:text/javascript;base64,' + Buffer.from(source).toString('base64'));
const data = validateData(JSON.parse(await fs.readFile(new URL('../data/resources.json', import.meta.url), 'utf8')));
const { resources, taxonomy } = data;
const selected = query => selectResources(resources, readState(query, taxonomy), taxonomy);
assert.equal(resources.length, 11);
// Private Google Drive links were removed; one resource has no public link yet.
assert.ok(resources.every(r => r.materials.every(m => !m.url.includes('drive.google.com'))));
assert.deepEqual(resources.filter(r => !r.materials.length).map(r => r.id), ['legacy-interventions-grieving-classrooms']);
// Every listing is a real resource whose materials are safe external https links.
assert.ok(resources.every(r => !r.isSample && r.materials.every(m => !m.isPlaceholder && /^https:\/\//.test(m.url) && safeMaterialURL(m.url) === m.url)));
for (const key of Object.keys(taxonomy)) for (const value of Object.keys(taxonomy[key])) assert.ok(resources.some(r => r[key].includes(value)));
assert.equal(selected('').length, 11);
assert.deepEqual(selected('topics=mathematics&languages=spanish').map(r => r.id).sort(), ['dreme-early-math-network', 'dreme-math-plus-activities']);
assert.equal(selected('languages=english&languages=spanish').length, 11);
assert.deepEqual(selected('audiences=families&audiences=policymakers').map(r => r.id).sort(), resources.filter(r => r.audiences.includes('families') || r.audiences.includes('policymakers')).map(r => r.id).sort());
assert.deepEqual(selected('q=%20PaTtErNiNg%20%20GUIDE%20').map(r => r.id), ['patterning-practice-guide']);
assert.equal(selected('q=zzzznothing').length, 0);
assert.deepEqual(selected('sort=desc').map(r => r.id), selected('').map(r => r.id).reverse());
assert.equal(selected('topics=unknown&sort=unknown').length, 11);
const state = readState('q=math&topics=mathematics&topics=literacy&languages=spanish&sort=desc', taxonomy);
assert.deepEqual(readState(writeState(state), taxonomy), state);
assert.equal(labels({}, 'topics', taxonomy), 'Not specified');
assert.doesNotThrow(() => validateData({taxonomy, resources: [{...resources[0], topics: null, materials: null}]}));
assert.throws(() => validateData({taxonomy, resources: [resources[0], resources[0]]}));
assert.throws(() => validateData({taxonomy, resources: [{...resources[0], topics: ['unknown']}]}));
for (const url of ['javascript:alert(1)', 'data:text/html,x', '//example.com', '/absolute', 'java\nscript:alert(1)']) assert.equal(safeMaterialURL(url), null);
assert.equal(safeMaterialURL('materials/activity.pdf'), 'materials/activity.pdf');
assert.equal(safeMaterialURL('https://example.com/material.pdf'), 'https://example.com/material.pdf');
// Spanish translations: every resource with a non-English language has one, and bad shapes are rejected.
assert.deepEqual(resources.filter(r => r.translations).map(r => r.id).sort(), resources.filter(r => r.languages.some(l => l !== 'english')).map(r => r.id).sort());
const bilingual = resources.find(r => r.translations);
assert.throws(() => validateData({taxonomy, resources: [{...bilingual, translations: {es: {...bilingual.translations.es, materials: []}}}]}));
assert.throws(() => validateData({taxonomy, resources: [{...bilingual, translations: {fr: {title: 'Titre'}}}]}));
assert.throws(() => validateData({taxonomy, resources: [{...bilingual, translations: {es: {description: 42}}}]}));
console.log('PASS: data coverage, external link safety, OR/AND filtering, search, sorting, URL round trip, missing metadata, validation, and URL safety.');
// Featured links must round-trip, combine with filters, and clear back to all resources.
assert.equal(selected('featured=1').length, 3);
assert.ok(selected('featured=1&topics=literacy').every(r => r.featured && r.topics.includes('literacy')));
assert.deepEqual(readState(writeState(readState('featured=1&q=math&audiences=families', taxonomy)), taxonomy), readState('featured=1&q=math&audiences=families', taxonomy));
assert.equal(selected('featured=unknown').length, 11);
console.log('PASS: featured selection and URL state.');
