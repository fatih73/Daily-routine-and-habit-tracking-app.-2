import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addDays,
  collectNotificationMedia,
  collectOutcomeMedia,
  findDueReminders,
  formatDisplayDate,
  getFrequencySummary,
  getPeriodQuotaProgress,
  getSlotStatus,
  getSubtaskStatus,
  getSubtasksProgress,
  getTaskDayOutcomeSummary,
  getTaskDayProgress,
  isTaskScheduledForDate,
  normalizeSlotsForCount,
  setSlotOutcome,
  setSubtaskOutcome,
  toggleSlotCompletion,
  toggleWholeTaskCompletion,
  updateSlotNote,
} from './scheduler';
import { TaskItem } from '../types/planner';
import { MAX_FILE_BYTES } from '../components/MediaAttachments';

function makeTask(overrides: Partial<TaskItem> = {}): TaskItem {
  return {
    id: 't1',
    title: 'Sonda',
    kind: 'habit',
    category: 'Health',
    frequency: 'daily',
    customDays: [1, 3, 5],
    targetCount: 4,
    startDate: '2026-11-01',
    dailyRepetitions: 3,
    slots: [
      { id: 's1', time: '09:00', label: 'Morning', reminderEnabled: true },
      { id: 's2', time: '14:00', label: 'Afternoon', reminderEnabled: true },
      { id: 's3', time: '20:00', label: 'Evening', reminderEnabled: true },
    ],
    generalNote: '',
    attachments: [],
    logs: {},
    createdAt: '2026-11-01T08:00:00.000Z',
    ...overrides,
  };
}

test('isTaskScheduledForDate respects daily, custom_days, and specific_date', () => {
  const dailyTask = makeTask({ frequency: 'daily', startDate: '2026-11-20' });
  assert.equal(isTaskScheduledForDate(dailyTask, '2026-11-19'), false);
  assert.equal(isTaskScheduledForDate(dailyTask, '2026-11-23'), true);

  // 2026-11-23 is Monday (day 1), 2026-11-24 is Tuesday (day 2)
  const customTask = makeTask({ frequency: 'custom_days', customDays: [1, 3, 5] });
  assert.equal(isTaskScheduledForDate(customTask, '2026-11-23'), true);
  assert.equal(isTaskScheduledForDate(customTask, '2026-11-24'), false);

  const datedTask = makeTask({
    frequency: 'specific_date',
    specificDate: '2026-11-28',
  });
  assert.equal(isTaskScheduledForDate(datedTask, '2026-11-23'), false);
  assert.equal(isTaskScheduledForDate(datedTask, '2026-11-28'), true);
});

test('multi-slot completion toggles and tracks progress accurately', () => {
  let task = makeTask();
  const dateKey = '2026-11-23';

  assert.deepEqual(getTaskDayProgress(task, dateKey), {
    doneCount: 0,
    totalCount: 3,
    isComplete: false,
  });

  task = toggleSlotCompletion(task, dateKey, 's1', '2026-11-23T09:05:00Z');
  assert.deepEqual(getTaskDayProgress(task, dateKey), {
    doneCount: 1,
    totalCount: 3,
    isComplete: false,
  });

  task = toggleSlotCompletion(task, dateKey, 's2', '2026-11-23T14:05:00Z');
  task = toggleSlotCompletion(task, dateKey, 's3', '2026-11-23T20:05:00Z');
  assert.deepEqual(getTaskDayProgress(task, dateKey), {
    doneCount: 3,
    totalCount: 3,
    isComplete: true,
  });

  // Toggle whole task when complete marks all incomplete
  task = toggleWholeTaskCompletion(task, dateKey);
  assert.deepEqual(getTaskDayProgress(task, dateKey), {
    doneCount: 0,
    totalCount: 3,
    isComplete: false,
  });
});

test('weekly and monthly quota templates compute period progress', () => {
  let weeklyTask = makeTask({
    frequency: 'weekly_target',
    targetCount: 4,
    dailyRepetitions: 1,
    slots: [{ id: 's1', time: '18:00', reminderEnabled: true }],
  });

  // Week of 2026-11-23 (Mon) to 2026-11-29 (Sun)
  weeklyTask = toggleSlotCompletion(weeklyTask, '2026-11-23', 's1');
  weeklyTask = toggleSlotCompletion(weeklyTask, '2026-11-25', 's1');

  const quota = getPeriodQuotaProgress(weeklyTask, '2026-11-26');
  assert.deepEqual(quota, {
    completedSessions: 2,
    targetCount: 4,
    periodLabel: 'this week',
    isQuotaMet: false,
  });

  weeklyTask = toggleSlotCompletion(weeklyTask, '2026-11-26', 's1');
  weeklyTask = toggleSlotCompletion(weeklyTask, '2026-11-27', 's1');
  assert.equal(getPeriodQuotaProgress(weeklyTask, '2026-11-26')?.isQuotaMet, true);
});

test('slot-specific notes persist independently of completion state', () => {
  let task = makeTask();
  task = updateSlotNote(task, '2026-11-23', 's2', 'Afternoon check complete');
  assert.equal(
    task.logs['2026-11-23'].slots['s2'].note,
    'Afternoon check complete'
  );
  assert.equal(task.logs['2026-11-23'].slots['s2'].completed, false);
});

test('findDueReminders triggers exact and advance reminders for slots and subtasks', () => {
  let task = makeTask({
    subtasks: [
      { id: 'sub1', title: 'Prep kit', reminderTime: '14:15', reminderEnabled: true },
    ],
  });
  task = toggleSlotCompletion(task, '2026-11-23', 's1'); // s1 (09:00) is done

  const seen = new Set<string>();
  const at0900 = findDueReminders([task], '2026-11-23', '09:00', seen);
  assert.equal(at0900.length, 0);

  // Advance reminder 15 mins before 14:00 -> fires at 13:45
  const at1345 = findDueReminders([task], '2026-11-23', '13:45', seen, {
    globalAdvanceMinutes: 15,
  });
  assert.equal(at1345.length, 1);
  assert.equal(at1345[0].kind, 'advance');
  assert.equal(at1345[0].minutesBefore, 15);
  assert.equal(at1345[0].slotId, 's2');

  // At 14:00, exact reminder for s2 AND 15m advance reminder for subtask sub1 (14:15)
  const at1400 = findDueReminders([task], '2026-11-23', '14:00', seen, {
    globalAdvanceMinutes: 15,
  });
  assert.equal(at1400.length, 2);
  const exactSlot = at1400.find((a) => a.kind === 'exact');
  const advSub = at1400.find((a) => a.subtaskId === 'sub1');
  assert.equal(exactSlot?.slotId, 's2');
  assert.equal(advSub?.kind, 'advance');

  at1400.forEach((a) => seen.add(a.id));
  const repeat1400 = findDueReminders([task], '2026-11-23', '14:00', seen, {
    globalAdvanceMinutes: 15,
  });
  assert.equal(repeat1400.length, 0);
});

test('failure status, subtasks outcome, and outcome media collection work accurately', () => {
  let task = makeTask({
    attachments: [
      {
        id: 'att-always',
        name: 'guide.png',
        type: 'image/png',
        size: 100,
        dataUrl: 'data:image/png;base64,AAA',
        createdAt: '2026-11-23T08:00:00Z',
        triggerOn: 'always',
      },
      {
        id: 'att-win',
        name: 'win.gif',
        type: 'image/gif',
        size: 200,
        dataUrl: 'data:image/gif;base64,BBB',
        createdAt: '2026-11-23T08:00:00Z',
        triggerOn: 'success',
      },
      {
        id: 'att-fail',
        name: 'fail.mp3',
        type: 'audio/mpeg',
        size: 300,
        dataUrl: 'data:audio/mpeg;base64,CCC',
        createdAt: '2026-11-23T08:00:00Z',
        triggerOn: 'failure',
      },
    ],
    subtasks: [{ id: 'sub1', title: 'Step A' }],
  });

  task = setSlotOutcome(task, '2026-11-23', 's1', 'failed');
  assert.equal(getSlotStatus(task.logs['2026-11-23'].slots['s1']), 'failed');
  assert.equal(getTaskDayOutcomeSummary(task, '2026-11-23').status, 'failed');

  task = setSubtaskOutcome(task, '2026-11-23', 'sub1', 'completed');
  assert.equal(getSubtaskStatus(task, '2026-11-23', 'sub1'), 'completed');
  assert.deepEqual(getSubtasksProgress(task, '2026-11-23'), {
    doneCount: 1,
    failedCount: 0,
    totalCount: 1,
  });

  const winMedia = collectOutcomeMedia(task, 'completed');
  assert.equal(winMedia.length, 1);
  assert.equal(winMedia[0].id, 'att-win');

  const failMedia = collectOutcomeMedia(task, 'failed');
  assert.equal(failMedia.length, 1);
  assert.equal(failMedia[0].id, 'att-fail');
});

test('multilingual summaries and 20 MB upload cap are configured cleanly', () => {
  assert.equal(MAX_FILE_BYTES, 20 * 1024 * 1024);
  const task = makeTask();
  assert.equal(getFrequencySummary(task, 'en'), 'Daily · 3x/day');
  assert.equal(getFrequencySummary(task, 'tr'), 'Günlük · Günde 3 kez');
  assert.equal(getFrequencySummary(task, 'ku'), 'Rojane · 3x/roj');
  assert.ok(formatDisplayDate('2026-11-23', 'ku').length > 0);
});

test('normalizeSlotsForCount and addDays behave cleanly', () => {
  const slots = normalizeSlotsForCount(
    [{ id: 'a', time: '09:00', reminderEnabled: true }],
    3
  );
  assert.equal(slots.length, 3);
  assert.equal(slots[0].id, 'a');
  assert.equal(addDays('2026-11-23', 2), '2026-11-25');
});

test('collectNotificationMedia resolves Start, Successful fallback, and preferred selection', () => {
  const task = makeTask({
    attachments: [
      {
        id: 'att-ref-1',
        name: 'guide.mp4',
        type: 'video/mp4',
        size: 1024,
        dataUrl: 'data:video/mp4;base64,AAA',
        createdAt: '2026-11-23T08:00:00Z',
        triggerOn: 'always',
      },
      {
        id: 'att-ref-2',
        name: 'calm.mp3',
        type: 'audio/mpeg',
        size: 512,
        dataUrl: 'data:audio/mpeg;base64,BBB',
        createdAt: '2026-11-23T08:00:00Z',
        triggerOn: 'always',
      },
    ],
  });

  const startMedia = collectNotificationMedia(task, 'start', {
    preferredMediaId: 'att-ref-2',
  });
  assert.equal(startMedia.length, 2);
  assert.equal(startMedia[0].id, 'att-ref-2');

  // Falls back to attached always media when no explicit 'success' trigger exists
  const successFallback = collectNotificationMedia(task, 'completed', {
    preferredMediaId: 'att-ref-2',
  });
  assert.equal(successFallback.length, 2);
  assert.equal(successFallback[0].id, 'att-ref-2');
});

test('slot-specific media and social links override general task media and fall back when empty', async () => {
  const { createLinkAttachment, getSocialEmbedInfo } = await import('./socialLinks');

  const ytGeneral = createLinkAttachment({
    url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
    title: 'General Win Video',
    triggerOn: 'success',
  });
  const ttEvening = createLinkAttachment({
    url: 'https://www.tiktok.com/@creator/video/7123456789012345678',
    title: 'Evening Slot Win',
    triggerOn: 'success',
  });
  const igMorning = createLinkAttachment({
    url: 'instagram.com/reel/Cx12345AbCd/',
    triggerOn: 'always',
  });
  const xFail = createLinkAttachment({
    url: 'https://x.com/user/status/1800000000000000000',
    triggerOn: 'failure',
  });

  assert.ok(ytGeneral && ttEvening && igMorning && xFail);
  assert.equal(ytGeneral.platform, 'youtube');
  assert.equal(ttEvening.platform, 'tiktok');
  assert.equal(igMorning.platform, 'instagram');
  assert.equal(xFail.platform, 'x');

  const ytEmbed = getSocialEmbedInfo(ytGeneral.dataUrl);
  assert.equal(
    ytEmbed.embedUrl,
    'https://www.youtube.com/embed/dQw4w9WgXcQ?autoplay=1&playsinline=1&rel=0'
  );
  const ttEmbed = getSocialEmbedInfo(ttEvening.dataUrl);
  assert.equal(
    ttEmbed.embedUrl,
    'https://www.tiktok.com/player/v1/7123456789012345678?autoplay=1&music_info=1'
  );
  const igEmbed = getSocialEmbedInfo(igMorning.dataUrl);
  assert.equal(
    igEmbed.embedUrl,
    'https://www.instagram.com/reel/Cx12345AbCd/embed/captioned/'
  );
  const xEmbed = getSocialEmbedInfo(xFail.dataUrl);
  assert.equal(
    xEmbed.embedUrl,
    'https://platform.twitter.com/embed/Tweet.html?id=1800000000000000000&theme=dark'
  );

  const task = makeTask({
    attachments: [ytGeneral, xFail],
    slots: [
      { id: 's1', time: '09:00', label: 'Morning', reminderEnabled: true, attachments: [igMorning] },
      { id: 's2', time: '14:00', label: 'Afternoon', reminderEnabled: true },
      { id: 's3', time: '20:00', label: 'Evening', reminderEnabled: true, attachments: [ttEvening] },
    ],
  });

  // Slot s3 has its own 'success' link -> plays ttEvening ONLY, not general ytGeneral
  const s3Win = collectNotificationMedia(task, 'completed', {
    dateKey: '2026-11-23',
    slotId: 's3',
  });
  assert.deepEqual(
    s3Win.map((m) => m.id),
    [ttEvening.id]
  );

  // Slot s2 has NO specific link -> falls back to overall task's ytGeneral
  const s2Win = collectNotificationMedia(task, 'completed', {
    dateKey: '2026-11-23',
    slotId: 's2',
  });
  assert.deepEqual(
    s2Win.map((m) => m.id),
    [ytGeneral.id]
  );

  // Slot s1 has its own 'always' link -> plays igMorning on start AND completion
  const s1Start = collectNotificationMedia(task, 'start', {
    dateKey: '2026-11-23',
    slotId: 's1',
  });
  assert.deepEqual(
    s1Start.map((m) => m.id),
    [igMorning.id]
  );

  // Failure on s2 falls back to task's xFail link
  const s2Fail = collectNotificationMedia(task, 'failed', {
    dateKey: '2026-11-23',
    slotId: 's2',
  });
  assert.deepEqual(
    s2Fail.map((m) => m.id),
    [xFail.id]
  );
});

test('canPlayLinkInApp and extended embed parsers handle timestamps, Vimeo, Spotify, and general links', async () => {
  const { createLinkAttachment, getSocialEmbedInfo, canPlayLinkInApp } =
    await import('./socialLinks');

  const ytTimed = createLinkAttachment({
    url: 'https://youtu.be/dQw4w9WgXcQ?t=1m30s',
    triggerOn: 'success',
  });
  const vimeo = createLinkAttachment({
    url: 'https://vimeo.com/76979871',
    triggerOn: 'always',
  });
  const spotify = createLinkAttachment({
    url: 'https://open.spotify.com/track/4cOdK2wGLETKBW3PvgPWqT',
    triggerOn: 'success',
  });
  const website = createLinkAttachment({
    url: 'https://example.com/checklist',
    triggerOn: 'failure',
  });

  assert.ok(ytTimed && vimeo && spotify && website);
  assert.equal(canPlayLinkInApp(ytTimed), true);
  assert.equal(canPlayLinkInApp(vimeo), true);
  assert.equal(canPlayLinkInApp(spotify), true);
  assert.equal(canPlayLinkInApp(website), false);

  assert.equal(
    getSocialEmbedInfo(ytTimed.dataUrl).embedUrl,
    'https://www.youtube.com/embed/dQw4w9WgXcQ?autoplay=1&playsinline=1&rel=0&start=90'
  );
  assert.equal(
    getSocialEmbedInfo(vimeo.dataUrl).embedUrl,
    'https://player.vimeo.com/video/76979871?autoplay=1'
  );
  assert.equal(
    getSocialEmbedInfo(spotify.dataUrl).embedUrl,
    'https://open.spotify.com/embed/track/4cOdK2wGLETKBW3PvgPWqT'
  );
});

test('attachmentToNativeMediaEntry maps YouTube links and content:// media URIs accurately', async () => {
  const { attachmentToNativeMediaEntry } = await import('./nativeAndroidBridge');

  const ytEntry = attachmentToNativeMediaEntry({
    id: 'm1',
    name: 'Motivation Clip',
    type: 'text/uri-list',
    size: 0,
    dataUrl: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
    externalUrl: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
    kind: 'link',
    platform: 'youtube',
    createdAt: '2026-12-08T00:00:00Z',
  });
  assert.deepEqual(ytEntry, {
    url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
    kind: 'youtube',
    title: 'Motivation Clip',
  });

  const safVideoEntry = attachmentToNativeMediaEntry({
    id: 'm2',
    name: 'coach.mp4',
    type: 'video/mp4',
    size: 0,
    dataUrl: 'content://com.android.providers.media.documents/document/video%3A42',
    kind: 'file',
    createdAt: '2026-12-08T00:00:00Z',
  });
  assert.deepEqual(safVideoEntry, {
    url: 'content://com.android.providers.media.documents/document/video%3A42',
    kind: 'video',
    title: 'coach.mp4',
  });

  const safAudioEntry = attachmentToNativeMediaEntry({
    id: 'm3',
    name: 'bell.mp3',
    type: 'audio/mpeg',
    size: 0,
    dataUrl: 'content://com.android.providers.media.documents/document/audio%3A12',
    kind: 'file',
    createdAt: '2026-12-08T00:00:00Z',
  });
  assert.deepEqual(safAudioEntry, {
    url: 'content://com.android.providers.media.documents/document/audio%3A12',
    kind: 'audio',
    title: 'bell.mp3',
  });

  const igLinkEntry = attachmentToNativeMediaEntry({
    id: 'm5',
    name: 'Instagram Reel',
    type: 'link/instagram',
    size: 0,
    dataUrl: 'https://www.instagram.com/reel/Cx12345AbCd/',
    externalUrl: 'https://www.instagram.com/reel/Cx12345AbCd/',
    kind: 'link',
    platform: 'instagram',
    createdAt: '2026-12-08T00:00:00Z',
  });
  assert.deepEqual(igLinkEntry, {
    url: 'https://www.instagram.com/reel/Cx12345AbCd/',
    kind: 'link',
    title: 'Instagram Reel',
  });

  assert.equal(
    attachmentToNativeMediaEntry({
      id: 'm4',
      name: 'unhydrated.mp4',
      type: 'video/mp4',
      size: 12000,
      dataUrl: 'idb://m4',
      kind: 'file',
      createdAt: '2026-12-08T00:00:00Z',
    }),
    undefined
  );
});


