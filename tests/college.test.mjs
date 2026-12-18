import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fixture, owner, secret } from './fixture.mjs';

test('College pilot with an isolated production server', async t => {
  const site = await fixture();
  t.after(() => site.close());
  await site.start();
  const dbFile = join(site.dir, 'fpms.json');
  const read = () => readFileSync(dbFile, 'utf8');
  const url = 'http://127.0.0.1:' + site.port;
  function client() {
    let cookie = '';
    return async (route, body, expected = 200, verb, extra = {}) => {
      const response = await fetch(url + '/api' + route, {
        method: verb ?? (body === undefined ? 'GET' : 'POST'),
        headers: { 'content-type': 'application/json', cookie, ...extra },
        body: JSON.stringify(body),
      });
      const header = response.headers.get('set-cookie');
      if (header) {
        assert.match(header, /HttpOnly.*Secure.*SameSite=Lax/);
        cookie = header.split(';')[0];
      }
      const text = await response.text();
      assert.ok(!text.includes('passwordHash'), route + ' returned a hash');
      const result = JSON.parse(text);
      assert.equal(response.status, expected, route + ' ' + response.status + ' ' + (result?.error || ''));
      return result;
    };
  }
  const master = client(), a = client(), b = client(), faculty = client(), tech = client(), guest = client();
  const login = (c, email, password, code) => c('/auth/login', { email, password }, code);
  const rotate = async (c, currentPassword) => {
    const newPassword = secret();
    await c('/auth/change-password', { currentPassword, newPassword });
    return newPassword;
  };
  const departmentId = 'dept-aa';
  let instructor, student, adminPass;
  const newStudent = { usn: 'TEST001', fullName: 'Test Student', currentYear: 2, currentSemester: 3, departmentId };
  const circular = { title: 'Advising', message: 'Synthetic notice', targetAudience: 'COLLEGE_WIDE' };

  await t.test('Health, missing routes and private files', async () => {
    assert.equal((await guest('/health')).status, 'healthy');
    await guest('/missing', undefined, 404);
    for (const path of ['/data/fpms_db.json', '/.env', '/src/server/db.ts', '/assets/aistudio/roster.pdf']) {
      assert.equal((await fetch(url + path)).status, 404);
    }
    assert.equal((await fetch(url + '/mit_logo.webp')).status, 200);
    assert.ok(!read().includes(site.password));
  });
  await t.test('Anonymous access, origin, session validation and master identity', async () => {
    await guest('/departments', undefined, 401);
    await guest('/auth/login', {}, 403, 'POST', { origin: 'https://other.example.test' });
    await login(guest, owner, secret(), 401);
    const { user } = await login(master, owner, site.password);
    assert.equal(user.departmentId, null);
    await guest('/auth/me', undefined, 401, 'GET', { cookie: 'fpms_session=' + user.id });
    assert.equal((await master('/auth/me')).user.departmentId, null);
    assert.deepEqual(await master('/departments'), []);
  });
  await t.test('Provision two departments, require rotation, disallow reuse', async () => {
    for (const [code, c] of [['AA', a], ['BB', b]]) {
      const email = code.toLowerCase() + '@example.test';
      const created = await master('/departments/provision', { code, name: 'Test ' + code, adminName: 'Demo', adminEmail: email }, 201);
      const pass = created.handoverCard.temporaryPassword;
      assert.ok(pass.length >= 12 && !read().includes(pass));
      await login(c, email, pass);
      await c('/students', undefined, 403);
      await c('/auth/change-password', { currentPassword: pass, newPassword: 'short' }, 400);
      const changed = await rotate(c, pass);
      if (code === 'AA') adminPass = changed;
      await login(guest, email, pass, 401);
      assert.equal((await c('/departments')).length, 1);
    }
    assert.doesNotMatch(JSON.stringify(await master('/departments')), /temporaryPassword/);
    await a('/departments/provision', {}, 403);
    await a('/institution', {}, 403, 'PUT');
  });
  await t.test('Faculty and technical staff onboarding with distinct permissions', async () => {
    for (const [isTeachingFaculty, c] of [[true, faculty], [false, tech]]) {
      const email = (isTeachingFaculty ? 'teacher' : 'lab') + '@example.test';
      const created = await a('/staff', { fullName: 'Test User', email, departmentId, designation: 'Staff', isTeachingFaculty }, 201);
      assert.equal(created.user.role, isTeachingFaculty ? 'FACULTY' : 'NON_TEACHING');
      if (isTeachingFaculty) instructor = created.user.id;
      await login(c, email, created.temporaryPassword);
      await rotate(c, created.temporaryPassword);
      await c('/students', undefined, 403);
      await c('/notifications/circular', circular, 403);
    }
    assert.equal((await a('/staff')).length, 2);
    assert.deepEqual(await b('/staff'), []);
    await b('/staff', { fullName: 'Duplicate', email: 'teacher@example.test', departmentId: 'dept-bb', designation: 'Staff' }, 409);
    assert.deepEqual(await b('/staff'), []);
  });
  await t.test('Student validation, duplicates, scope and deletion safeguards', async () => {
    await a('/students', { ...newStudent, currentYear: 5 }, 400);
    student = await a('/students', newStudent, 201);
    await a('/students', newStudent, 400);
    await b('/students?departmentId=dept-aa', undefined, 403);
    await b('/students/' + student.id, undefined, 404, 'DELETE');
    assert.deepEqual(await b('/students'), []);
    assert.equal((await a('/students')).length, 1);
    await master('/departments/dept-aa', undefined, 409, 'DELETE');
  });
  await t.test('Subject creation and balanced section preview', async () => {
    await a('/academic-subjects', { departmentId, year: 2, semester: 3, code: 'CS301', title: 'Sample' }, 201);
    assert.equal((await a('/academic-subjects')).length, 1);
    assert.deepEqual(await b('/academic-subjects'), []);
    const plan = await a('/section-allocations/preview', { departmentId, yearOfStudy: 2, method: 'RANDOM',
      sections: [{ name: 'Section A', capacity: 30, targetCount: 1 }] });
    assert.equal(plan.eligibleCount, 1);
    const payload = { departmentId, yearOfStudy: 2, semester: 3, method: 'RANDOM',
      sections: [{ name: 'Section A', capacity: 30 }], students: plan.result.allocatedStudents, summary: plan.result.summary };
    await a('/section-allocations/publish', { ...payload, students: [...payload.students, ...payload.students] }, 409);
    const published = await a('/section-allocations/publish', payload);
    assert.equal(published.updatedStudentsCount, 1);
    assert.equal((await a('/students'))[0].section, 'Section A');
    await b('/section-allocations/' + published.run.id, undefined, 404);
  });
  await t.test('Publish a mentor allocation and verify the assigned faculty view', async () => {
    const plan = { departmentId, studentYear: 2, publishImmediately: true,
      groups: [{ mentorId: instructor, mentorName: 'Test User', studentIds: [student.id] }] };
    await a('/mentor-allocation/save', { ...plan, groups: [...plan.groups, ...plan.groups] }, 400);
    await a('/mentor-allocation/save', plan, 201);
    await a('/mentor-allocation/save', { ...plan, publishImmediately: false }, 201);
    assert.equal((await faculty('/mentor-allocation/my-students')).length, 1);
    assert.deepEqual(await tech('/mentor-allocation/my-students'), []);
  });
  await t.test('Timetables keep drafts separate, block conflicts and preserve the published schedule', async () => {
    const slot = { day: 'MON', periodIndex: 0, courseCode: 'CS301', facultyUserId: instructor, facultyName: 'Demo' };
    const table = { section: 'Section A', roomNumber: '301', schedule: [slot] };
    const payload = { departmentId, year: 2, semester: '3rd Semester', timetables: [table], publishAll: true };
    const save = '/timetables/multi-section-save';
    await a(save, { ...payload, timetables: [{ ...table, schedule: [] }] }, 400);
    await a(save, payload);
    await a(save, { ...payload, timetables: [table, { ...table, section: 'Section B', roomNumber: '302' }] }, 409);
    await a(save, { ...payload, publishAll: false, timetables: [{ ...table, schedule: [] }] });
    const visible = await faculty('/timetables/structured');
    assert.equal(visible.length, 1);
    assert.equal(visible[0].schedule[0].courseCode, slot.courseCode);
    await a(save, { ...payload, timetables: [{ ...table, roomNumber: '302' }] });
    assert.equal((await faculty('/timetables/structured'))[0].roomNumber, '302');
    assert.deepEqual(await b('/timetables/structured'), []);
  });
  await t.test('Portfolio, circular scope and public feed privacy', async () => {
    await faculty('/portfolio', { category: 'WORKSHOP', title: 'Test', eventDate: '2026-05-10' }, 201);
    const entries = await faculty('/portfolio?scope=mine');
    assert.equal(entries.length, 1);
    assert.equal(entries[0].status, 'RECORDED');
    const query = { facultyUserId: instructor, useAi: false, academicYear: entries[0].academicYear };
    const report = await faculty('/reports/generate', query);
    assert.equal(report.sections[0].recordCount, 1);
    assert.equal(report.statisticalMetrics.verifiedCount, 0);
    assert.deepEqual((await a('/reports/generate', query)).sections, report.sections);
    await b('/reports/generate', query, 404);
    assert.deepEqual(await b('/portfolio'), []);
    await a('/notifications/circular', circular, 201);
    assert.ok((await faculty('/notifications')).some(n => n.title === circular.title));
    assert.ok(!(await b('/notifications')).some(n => n.title === circular.title));
    await faculty('/feed', { title: 'Restricted', content: 'Internal', visibility: 'PUBLIC', isPinned: true }, 201);
    assert.deepEqual(await guest('/feed'), []);
    await a('/feed', { title: 'Approved', content: 'Synthetic', visibility: 'PUBLIC' }, 201);
    assert.deepEqual((await guest('/feed')).filter(p => p.isApproved && p.visibility === 'PUBLIC').map(p => p.title), ['Approved']);
    await master('/notifications/circular', { ...circular, title: 'All departments' }, 201);
    const broadcast = (await a('/notifications')).find(n => n.title === 'All departments');
    await a('/notifications/' + broadcast.id, undefined, 200, 'DELETE');
    assert.ok((await b('/notifications')).some(n => n.title === 'All departments'));
  });
  await t.test('Department admin can reset staff only within their department', async () => {
    await b('/staff/' + instructor + '/reset-password', {}, 404);
    const result = await a('/staff/' + instructor + '/reset-password', {});
    await faculty('/auth/me', undefined, 401);
    await login(faculty, result.email, result.temporaryPassword);
    assert.ok((await faculty('/auth/me')).user.mustChangePassword);
    await rotate(faculty, result.temporaryPassword);
  });
  await t.test('HOD onboarding and deactivation', async () => {
    const hod = client();
    const account = await a('/departments/dept-aa/hod-details', { fullName: 'Head', email: 'head@example.test' });
    await login(hod, account.hodUser.email, account.temporaryPassword);
    await rotate(hod, account.temporaryPassword);
    assert.equal((await hod('/students')).length, 1);
    await hod('/staff', {}, 403);
    await hod('/departments/dept-bb/assign-hod', {}, 403);
    await master('/departments/dept-bb', { active: false }, 200, 'PUT');
    await b('/auth/me', undefined, 401);
    await master('/departments/dept-bb', { active: true }, 200, 'PUT');
    await b('/auth/me', undefined, 401);
  });
  await t.test('Reset invalidates the previous password and session, logout revokes access', async () => {
    const { handoverCard } = await master('/departments/dept-aa/reset-admin-credentials',
      { fullName: 'Replacement', email: 'changed@example.test', staffId: 'TEST-NEW' });
    await a('/auth/me', undefined, 401);
    await login(a, 'changed@example.test', adminPass, 401);
    await login(a, 'changed@example.test', handoverCard.temporaryPassword);
    await rotate(a, handoverCard.temporaryPassword);
    await a('/auth/logout', {});
    await a('/auth/me', undefined, 401);
  });
  await t.test('Throttle repeated failures on the isolated test account', async () => {
    for (let i = 0; i < 6; i++) await login(guest, 'absent@example.test', secret(), 401);
    await login(guest, 'absent@example.test', secret(), 429);
  });
  await t.test('Restart preserves records, clears sessions and refuses damaged data', async () => {
    await site.start(undefined, false);
    await master('/auth/me', undefined, 401);
    await login(master, owner, site.password);
    assert.equal((await master('/departments')).length, 2);
    assert.equal((await master('/students'))[0].usn, newStudent.usn);
    assert.doesNotMatch(read(), /temporaryPassword/);
    await site.stop();
    writeFileSync(dbFile, '{broken');
    await assert.rejects(site.start(), /SyntaxError/);
    assert.equal(read(), '{broken');
  });
});
