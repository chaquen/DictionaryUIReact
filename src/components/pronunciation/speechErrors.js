/** Messages for speech recognition errors (#2, #3), with their help keys. */
export const SPEECH_ERRORS = {
  'not-allowed': { text: 'Allow the microphone to practise.', help: 'say.error.mic' },
  'service-not-allowed': { text: 'Allow the microphone to practise.', help: 'say.error.mic' },
  'audio-capture': { text: 'No microphone was found.', help: 'say.error.noMic' },
  'no-speech': { text: "I didn't hear anything. Try again.", help: 'say.error.silence' },
  timeout: { text: "I didn't hear anything. Try again.", help: 'say.error.silence' },
  network: { text: 'Speech recognition needs a connection in this browser.', help: 'say.error.network' },
  'install-failed': {
    text: "On-device recognition isn't available here. Press the button again to use Google's service.",
    help: 'say.error.install',
  },
};

export const GENERIC_SPEECH_ERROR = { text: 'Something went wrong. Try again.', help: 'say.error.generic' };

export const speechError = (code) => SPEECH_ERRORS[code] ?? GENERIC_SPEECH_ERROR;
