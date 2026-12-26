import { useCallback, useRef, useState } from 'react';
import { getFullHistory } from '../api';

/** Gère le chargement de l'historique complet et des stats depuis Google Sheets. */
export function useHistory(userToken, spreadsheetId) {
  const [historyData, setHistoryData] = useState([]);
  const [historyStatus, setHistoryStatus] = useState('idle');
  const [historyError, setHistoryError] = useState('');
  const historyRequestRef = useRef(null);

  const loadHistory = useCallback(() => {
    if (!userToken || !spreadsheetId) return Promise.resolve(false);
    if (historyRequestRef.current) return historyRequestRef.current;

    setHistoryStatus('loading');
    setHistoryError('');
    const request = getFullHistory(userToken, spreadsheetId)
      .then((data) => {
        setHistoryData(data);
        setHistoryStatus('success');
        return true;
      })
      .catch((err) => {
        console.error('Erreur chargement historique', err);
        setHistoryError(err?.message || 'Impossible de charger le journal des séances.');
        setHistoryStatus('error');
        return false;
      })
      .finally(() => {
        historyRequestRef.current = null;
      });

    historyRequestRef.current = request;
    return request;
  }, [userToken, spreadsheetId]);

  const invalidate = useCallback(() => {
    setHistoryData([]);
    setHistoryError('');
    setHistoryStatus('idle');
  }, []);

  return {
    historyData,
    setHistoryData,
    historyStatus,
    historyError,
    isLoadingHistory: historyStatus === 'loading',
    loadHistory,
    invalidate,
  };
}
