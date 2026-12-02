import {useTranslation} from 'react-i18next';

export function DataRecoveryNotice({error,hasData=false,loading=false,onRetry,retryLabel}) {
  const {t}=useTranslation();
  return <div className="data-recovery-notice" role="status">
    <span aria-hidden="true">⚠</span>
    <div><p>{t(error?.code==='API_VERIFICATION_REQUIRED'?'data_verification':'data_unavailable')}</p>{hasData&&<p className="data-recovery-retained">{t('data_retained')}</p>}</div>
    <button type="button" disabled={loading} onClick={onRetry} aria-label={t(retryLabel)}>{t(loading?'data_retrying':'data_retry')}</button>
  </div>;
}
