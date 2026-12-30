/* Host and media configuration.
   A host page may define window.STORE_CUPBOARD_HOST before this script loads to override any field. */
(function () {
  'use strict';
  const S3 = (window.S3 = window.S3 || {});

  const defaults = {
    /* One state record is kept per learner and segment. */
    learnerId: 'local',

    /* Segment 4 destination. Leave both null to finish locally with the front-desk reminder.
       segment4Url: string URL, or onContinue: function(detail) supplied by the host. */
    segment4Url: null,
    onContinue: null,

    /* Called once with the completion detail, in addition to the `segmentComplete` window event. */
    onComplete: null,

    /* Words the host already holds for the learner. Shape: [{ id, name, use, image }] (image optional). */
    hostWords: { signs: [], warning: [] },

    /* Local media replacements, keyed by cue id (audio) or screen id (video).
       Files are requested only when listed here, so an empty map causes no network requests.
       audio example: { '3.1.1:pic-1': 'media/audio/3.1.1_pic-1.mp3' }
       video example: { '3.1.1': 'media/video/3.1.1.mp4', '3.5.12': 'media/video/3.5.12.mp4' } */
    media: { audio: {}, video: {} },

    /* Longest single recording, in seconds. */
    maxRecordingSeconds: 12
  };

  const host = window.STORE_CUPBOARD_HOST || {};
  S3.CONFIG = Object.assign({}, defaults, host);
  S3.CONFIG.hostWords = Object.assign({ signs: [], warning: [] }, host.hostWords || {});
  S3.CONFIG.media = {
    audio: Object.assign({}, (host.media && host.media.audio) || {}),
    video: Object.assign({}, (host.media && host.media.video) || {})
  };

  const params = new URLSearchParams(location.search);
  S3.DEV = params.get('dev') === '1';
})();
