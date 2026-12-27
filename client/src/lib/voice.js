import { useCallback, useEffect, useRef, useState } from 'react';

function getSpeechRecognitionCtor() {
  if (typeof window === 'undefined') return null;
  return window.SpeechRecognition || window.webkitSpeechRecognition || null;
}

function getPermissionErrorMessage(err) {
  const name = err?.name || '';
  if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
    return 'Microphone access was denied. Enable it in your browser settings to dictate.';
  }
  if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
    return 'No microphone was found on this device.';
  }
  if (name === 'NotReadableError' || name === 'TrackStartError') {
    return 'Your microphone is in use by another app.';
  }
  return 'Could not access your microphone. You can keep typing instead.';
}

function getRecognitionErrorMessage(code) {
  switch (code) {
    case 'not-allowed':
    case 'service-not-allowed':
      return 'Microphone access was denied. Enable it in your browser settings to dictate.';
    case 'audio-capture':
      return 'No microphone signal detected. Check your input device.';
    case 'no-speech':
      return 'No speech detected. Try again when you are ready.';
    case 'network':
      return 'Voice dictation needs an internet connection right now.';
    default:
      return 'Voice dictation stopped unexpectedly. You can keep typing instead.';
  }
}

function appendTranscript(baseText, transcript) {
  const addition = transcript.trim();
  if (!addition) return baseText;
  if (!baseText) return addition;
  const separator = /\s$/.test(baseText) ? '' : ' ';
  return `${baseText}${separator}${addition}`;
}

export function useVoiceInput({ value, onChange } = {}) {
  const supported = Boolean(getSpeechRecognitionCtor());
  const [isListening, setIsListening] = useState(false);
  const [error, setError] = useState('');

  const valueRef = useRef(value ?? '');
  const onChangeRef = useRef(onChange);
  const recognitionRef = useRef(null);
  const baseTextRef = useRef('');
  const startingRef = useRef(false);
  const attemptIdRef = useRef(0);
  const activeInstanceIdRef = useRef(0);
  const finishingInstanceIdRef = useRef(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    valueRef.current = value ?? '';
  }, [value]);

  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  // Graceful stop: keeps accepting the active session's final recognition result before disconnecting.
  const stop = useCallback(() => {
    attemptIdRef.current += 1;
    startingRef.current = false;

    const instance = recognitionRef.current;
    if (instance) {
      finishingInstanceIdRef.current = activeInstanceIdRef.current;
      try {
        instance.stop();
      } catch {
        activeInstanceIdRef.current = 0;
        finishingInstanceIdRef.current = null;
        recognitionRef.current = null;
        try {
          instance.abort();
        } catch {
          // Ignore teardown errors on stopped instances.
        }
      }
    }

    if (mountedRef.current) {
      setIsListening(false);
    }
  }, []);

  // Hard cancel: immediately invalidates any in-flight start or active recognition results (e.g. manual edit, submit, unmount).
  const cancel = useCallback(() => {
    attemptIdRef.current += 1;
    activeInstanceIdRef.current = 0;
    finishingInstanceIdRef.current = null;
    startingRef.current = false;

    const instance = recognitionRef.current;
    if (instance) {
      recognitionRef.current = null;
      instance.onresult = null;
      instance.onerror = null;
      instance.onend = null;
      try {
        instance.abort();
      } catch {
        // Ignore teardown errors on aborted instances.
      }
    }

    if (mountedRef.current) {
      setIsListening(false);
    }
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      attemptIdRef.current += 1;
      activeInstanceIdRef.current = 0;
      finishingInstanceIdRef.current = null;
      startingRef.current = false;
      const instance = recognitionRef.current;
      recognitionRef.current = null;
      if (instance) {
        instance.onresult = null;
        instance.onerror = null;
        instance.onend = null;
        try {
          instance.abort();
        } catch {
          // Ignore teardown errors during unmount.
        }
      }
    };
  }, []);

  const clearError = useCallback(() => {
    setError('');
  }, []);

  const start = useCallback(async () => {
    const SpeechRecognition = getSpeechRecognitionCtor();
    if (!SpeechRecognition) {
      setError('Voice dictation is not supported in this browser.');
      return;
    }

    if (startingRef.current) return;

    // Clear any previous finishing recognition instance cleanly before starting a new session.
    if (recognitionRef.current) {
      const prev = recognitionRef.current;
      recognitionRef.current = null;
      prev.onresult = null;
      prev.onerror = null;
      prev.onend = null;
      try {
        prev.abort();
      } catch {
        // Ignore teardown errors.
      }
    }

    const myAttemptId = attemptIdRef.current + 1;
    attemptIdRef.current = myAttemptId;
    activeInstanceIdRef.current = 0;
    finishingInstanceIdRef.current = null;
    startingRef.current = true;
    setError('');

    const isStillCurrentAttempt = () =>
      mountedRef.current && attemptIdRef.current === myAttemptId;

    if (typeof navigator !== 'undefined' && navigator.mediaDevices?.getUserMedia) {
      let stream = null;
      try {
        stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      } catch (err) {
        if (isStillCurrentAttempt()) {
          startingRef.current = false;
          setIsListening(false);
          setError(getPermissionErrorMessage(err));
        }
        return;
      } finally {
        if (stream) {
          stream.getTracks().forEach((track) => track.stop());
        }
      }
    }

    if (!isStillCurrentAttempt()) {
      return;
    }

    let recognition;
    try {
      recognition = new SpeechRecognition();
    } catch {
      if (isStillCurrentAttempt()) {
        startingRef.current = false;
        setError('Voice dictation could not start in this browser.');
      }
      return;
    }

    const instanceId = myAttemptId;
    baseTextRef.current = typeof valueRef.current === 'string' ? valueRef.current : '';
    recognition.lang = 'en-US';
    recognition.continuous = true;
    recognition.interimResults = true;

    const isActiveInstance = () =>
      mountedRef.current &&
      recognitionRef.current === recognition &&
      activeInstanceIdRef.current === instanceId;

    recognition.onresult = (event) => {
      if (!isActiveInstance()) return;
      let finalText = '';
      let interimText = '';
      for (let i = 0; i < event.results.length; i += 1) {
        const result = event.results[i];
        const piece = result?.[0]?.transcript || '';
        if (result.isFinal) {
          finalText += piece;
        } else {
          interimText += piece;
        }
      }
      const nextValue = appendTranscript(baseTextRef.current, `${finalText}${interimText}`);
      onChangeRef.current?.(nextValue);
    };

    recognition.onerror = (event) => {
      if (!isActiveInstance()) return;
      if (event?.error === 'aborted' && finishingInstanceIdRef.current === instanceId) return;
      setError(getRecognitionErrorMessage(event?.error));
    };

    recognition.onend = () => {
      if (!isActiveInstance()) return;
      recognitionRef.current = null;
      activeInstanceIdRef.current = 0;
      finishingInstanceIdRef.current = null;
      startingRef.current = false;
      setIsListening(false);
    };

    recognitionRef.current = recognition;
    activeInstanceIdRef.current = instanceId;
    try {
      recognition.start();
      if (isStillCurrentAttempt()) {
        startingRef.current = false;
        setIsListening(true);
      }
    } catch {
      if (isActiveInstance()) {
        recognitionRef.current = null;
        activeInstanceIdRef.current = 0;
        finishingInstanceIdRef.current = null;
        startingRef.current = false;
        setIsListening(false);
        setError('Voice dictation could not start. Please try again.');
      }
    }
  }, []);

  const toggle = useCallback(() => {
    if (!supported) {
      setError('Voice dictation is not supported in this browser.');
      return;
    }
    const isActivelyRunning =
      isListening ||
      startingRef.current ||
      (recognitionRef.current && finishingInstanceIdRef.current !== activeInstanceIdRef.current);
    if (isActivelyRunning) {
      stop();
    } else {
      start();
    }
  }, [isListening, start, stop, supported]);

  return {
    supported,
    isListening,
    error,
    clearError,
    toggle,
    stop,
    cancel,
  };
}
