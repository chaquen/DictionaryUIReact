import { useCallback, useEffect, useState } from 'react';
import { useRepositories } from '../context/RepositoryContext';

/**
 * The on-device AI tutor (#7, #9) and whether it can be used here:
 * 'checking', 'available', 'downloadable', 'downloading' or 'unavailable'.
 * `prepare()` downloads the model and must be called from a click.
 */
export function useAiTutor() {
  const { aiTutor } = useRepositories();
  const [status, setStatus] = useState('checking');
  const [progress, setProgress] = useState(null);

  useEffect(() => {
    let active = true;
    aiTutor.availability().then((s) => active && setStatus(s));
    return () => {
      active = false;
    };
  }, [aiTutor]);

  const prepare = useCallback(async () => {
    setStatus('downloading');
    setProgress(0);
    const result = await aiTutor.prepare({ onProgress: setProgress });
    setStatus(result.status === 'ok' ? 'available' : await aiTutor.availability());
  }, [aiTutor]);

  return { tutor: aiTutor, status, progress, prepare };
}
