import {useEffect,useLayoutEffect,useState,useRef} from 'react';
import {useTranslation} from 'react-i18next';
import {fetchMarketImpactAlerts} from '../services/api.js';
import {useNewsTitles} from '../hooks/useNewsTitles.js';
import {visibleMarketAlerts,tickerMarketAlerts,tickerDuration} from '../utils/marketImpact.js';
import {homeBreakingAlerts,homeStoryGroup} from '../utils/homeDiscovery.js';
import {DataRecoveryNotice} from './DataRecoveryNotice.jsx';

export function MarketImpactAlert({hideWhenEmpty=false,home=false,onAlertsChange}) {
  const {t,i18n}=useTranslation();
  const [data,setData]=useState(null),[error,setError]=useState(false),[clock,setClock]=useState(Date.now);
  const [loading,setLoading]=useState(false),[attempt,setAttempt]=useState(0);
  const [paused,setPaused]=useState(false),[distance,setDistance]=useState(1640);
  const sequenceRef=useRef(null);
  useEffect(()=>{
    let alive=true,running=false;
    const controller=new AbortController();
    const read=async()=>{
      if(running||document.visibilityState==='hidden')return;
      running=true;setClock(Date.now());setLoading(true);
      try {
        const result=await fetchMarketImpactAlerts(controller.signal);
        if(alive){setData(result);setError(false);}
      } catch(error) {if(alive)setError(error);}
      finally {running=false;if(alive){setClock(Date.now());setLoading(false);}}
    };
    const visible=()=>{if(document.visibilityState==='visible')void read();};
    void read();
    const timer=setInterval(read,60_000);
    document.addEventListener('visibilitychange',visible);
    return()=>{alive=false;controller.abort();clearInterval(timer);document.removeEventListener('visibilitychange',visible);};
  },[attempt]);
  const available=visibleMarketAlerts(data,[],clock);
  const candidates=home?available.filter(homeStoryGroup):hideWhenEmpty?homeBreakingAlerts(available,clock):available;
  const alerts=tickerMarketAlerts(candidates),partial=error||data?.status==='partial'||data?.status==='unavailable';
  const localizedTitle=useNewsTitles(alerts,i18n.language,12);
  const alertSignature=alerts.map(a=>a.url).join('|');
  useEffect(()=>{onAlertsChange?.(alerts);},[alertSignature,onAlertsChange]);
  useLayoutEffect(()=>{
    const node=sequenceRef.current;
    if(!node)return;
    const measure=()=>setDistance(node.getBoundingClientRect().width||1640);
    measure();
    const observer=new ResizeObserver(measure);
    observer.observe(node);
    return()=>observer.disconnect();
  },[alertSignature,i18n.language]);
  const params=new URLSearchParams(window.location.search);
  params.set('news','global');
  const detailsLink=`${window.location.pathname}?${params}#fundamentals`;
  const date=value=>Number.isFinite(Date.parse(value))?new Date(value).toLocaleString(i18n.language,{day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit',timeZoneName:'short'}):'—';
  const title=item=>{
    if(item.topic==='fed_decision'&&item.decision){
      const range=[item.decision.lower,item.decision.upper].map(x=>x.toLocaleString(i18n.language,{maximumFractionDigits:2})).join('–')+'%';
      return t('impact_fed_'+item.decision.action,{range});
    }
    return localizedTitle(item);
  };
  const status=t(!data?(error?'impact_unknown':'impact_loading'):available.length?'impact_hidden':partial?'impact_unknown':'impact_empty');
  const headline=item=><><strong>{title(item)}</strong><span className="ticker-source" translate="no">{item.source}</span><time dateTime={item.publishedAt}>{date(item.publishedAt)}</time><span className="ticker-separator" aria-hidden="true">✦</span></>;
  if(hideWhenEmpty&&!alerts.length&&!error)return null;
  return <>
    <section className={`impact-ticker ${alerts.length?'has-news':''}`} aria-label={t('impact_title')}>
      <a className="impact-ticker-label" href={detailsLink} title={t('world_full')}><span aria-hidden="true">🗞️</span> {t(home?'impact_ticker_market':'impact_ticker_title')}</a>
      <div className="impact-ticker-window">
        <div style={{'--ticker-duration':`${tickerDuration(distance)}s`,'--ticker-distance':`${distance}px`}} className={`impact-ticker-track ${paused||!alerts.length?'is-paused':''}`}>
          <div ref={sequenceRef} className="impact-ticker-sequence">
            {alerts.length?alerts.map(item=><a key={item.id} href={detailsLink}>{headline(item)}</a>):<span className="ticker-status">{status}</span>}
          </div>
          {alerts.length>0&&<div className="impact-ticker-sequence" aria-hidden="true">{alerts.map(item=><span key={item.id}>{headline(item)}</span>)}</div>}
        </div>
      </div>
      {partial&&<span title={t('impact_partial')} className="ticker-warning" role="status">⚠</span>}
      {alerts.length>0&&<button type="button" onClick={()=>setPaused(value=>!value)} aria-label={t(paused?'impact_resume':'impact_pause')} title={t(paused?'impact_resume':'impact_pause')} aria-pressed={paused}>{paused?'▶':'Ⅱ'}</button>}
    </section>
    {error&&<DataRecoveryNotice error={error} hasData={alerts.length>0} loading={loading} onRetry={()=>setAttempt(value=>value+1)} retryLabel="data_retry_ticker"/>}
    <p className="sr-only" aria-live="polite">{alerts.map(title).join('. ')}</p>
  </>;
}
