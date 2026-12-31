const test = require('node:test');
const assert = require('node:assert/strict');
const {generatePlan, chapters, toCSV} = require('../reading-plan.js');
const selections = {all:1189,new:260,gospels:89,psalms:150,john:21};
for(const [scope,count] of Object.entries(selections)) {
  test(scope + ' chapter integrity and contiguous schedule at varying paces', () => {
    for(const days of [1,21,30,90,365,count].filter(d=>d<=count)) {
      const plan = generatePlan(scope,days,'2027-01-01');
      assert.equal(plan.rows.length, days);
      assert.equal(plan.count, count);
      assert.deepEqual(plan.rows.flatMap(r=>r.chapters), chapters(scope));
      for(const row of plan.rows) {
        assert.ok(row.chapters.length>=plan.min && row.chapters.length<=plan.max);
        assert.ok(row.reading);
      }
    }
  });
}
test('365-day plan finishes Dec 31 and covers Genesis through Revelation', () => {
  const p=generatePlan('all',365,'2027-01-01');
  assert.equal(p.rows[0].reading, 'Genesis 1–3');
  assert.ok(p.rows.at(-1).reading.endsWith('22'));
  assert.equal(p.rows.at(-1).date.toISOString().slice(0,10),'2027-12-31');
  assert.equal(p.min,3); assert.equal(p.max,4);
});
test('leap day and dates use UTC calendar days', () => {
  const p=generatePlan('john',4,'2028-02-28');
  assert.deepEqual(p.rows.map(r=>r.date.toISOString().slice(0,10)),['2028-02-28','2028-02-29','2028-03-01','2028-03-02']);
});
test('invalid inputs rejected', () => {
  for(const a of [['john',22,'2027-01-01'],['all',1.5,'2027-01-01'],['all',0,'2027-01-01'],['all',365,'2027-02-29'],['all',365,''],['constructor',1,'2027-01-01']]) assert.throws(()=>generatePlan(...a));
});
test('CSV includes dates and checklist status', () => {
  const csv=toCSV(generatePlan('john',21,'2027-01-01'),[1]);
  assert.match(csv,/1,2027-01-01,"John 1",Yes/);
  assert.match(csv,/21,2027-01-21,"John 21",No/);
  assert.equal(csv.trim().split('\r\n').length,22);
});
