import { useState, useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { fetchAnalysis, fetchFearGreed } from '../services/api.js';
import { getAnalysisType } from '../data/assetCatalog.js';
import { AssetRangeContext } from './AssetRangeContext.jsx';
import { ScoreGauge, ComponentScore } from './TechnicalScore.jsx';
import { ANALYSIS_DAYS } from '../utils/marketConventions.js';
import {formatNumeric} from '../utils/numberFormat.js';

// ── Indicator education content ───────────────────────────────
const INDICATOR_INFO = {
  'RSI (14)': {
    fullName: 'Relative Strength Index',
    description:
      'Oscilador de momentum que mide la velocidad y magnitud de los movimientos de precio en una escala de 0 a 100.',
    levels: [
      { color: 'text-red-400',   label: '> 70 — Sobrecomprado', desc: 'Posible corrección o agotamiento del impulso alcista.' },
      { color: 'text-slate-400', label: '30–70 — Zona neutral',  desc: 'El activo se mueve sin señal clara de extremo.' },
      { color: 'text-green-400', label: '< 30 — Sobrevendido',   desc: 'Posible rebote o agotamiento del impulso bajista.' },
    ],
    tip: 'Creado por J. Welles Wilder (1978). Funciona mejor en mercados laterales. En tendencias fuertes puede mantenerse sobrecomprado/vendido mucho tiempo.',
  },
  'MACD (12/26/9)': {
    fullName: 'Moving Average Convergence Divergence',
    description:
      'Indicador de tendencia y momentum que calcula la diferencia entre la EMA de 12 y 26 períodos, con una línea de señal de 9 períodos.',
    levels: [
      { color: 'text-green-400', label: 'Histograma > 0',         desc: 'El MACD está por encima de su señal: momentum alcista.' },
      { color: 'text-red-400',   label: 'Histograma < 0',         desc: 'El MACD está por debajo de su señal: momentum bajista.' },
      { color: 'text-amber-400', label: 'Cruce de líneas',        desc: 'El cruce del MACD con su señal describe un cambio de impulso; puede generar señales falsas.' },
    ],
    tip: 'El valor mostrado es el histograma (MACD − señal). Una divergencia requiere comparar varios giros y no confirma una reversión.',
  },
  'EMA 20 / 50': {
    fullName: 'Exponential Moving Average',
    description:
      'Media móvil que pondera más los precios recientes. Se usan dos períodos (20 y 50) para detectar cruces de tendencia.',
    levels: [
      { color: 'text-green-400', label: 'EMA20 > EMA50', desc: 'La media rápida está sobre la lenta: alineación alcista histórica; no demuestra que acabe de producirse un cruce.' },
      { color: 'text-red-400',   label: 'EMA20 < EMA50', desc: 'La media rápida está bajo la lenta: alineación bajista histórica; no confirma por sí sola el próximo movimiento.' },
    ],
    tip: 'La EMA da más peso a observaciones recientes. Medias de 20/50 periodos y cruces de 50/200 son configuraciones distintas; su utilidad depende del activo y del horizonte.',
  },
  'Bollinger (20)': {
    fullName: 'Bandas de Bollinger',
    description:
      'Canal de volatilidad formado por una SMA-20 como banda central, más y menos 2 desviaciones estándar. Las bandas se expanden en alta volatilidad y se contraen en baja.',
    levels: [
      { color: 'text-red-400',   label: 'Precio en banda superior', desc: 'Precio alto respecto a su media reciente; puede continuar junto a la banda y no implica vender.' },
      { color: 'text-green-400', label: 'Precio en banda inferior', desc: 'Precio bajo respecto a su media reciente; no demuestra infravaloración ni garantiza un rebote.' },
      { color: 'text-amber-400', label: 'Squeeze (bandas estrechas)', desc: 'Baja volatilidad. Suele anteceder a un movimiento fuerte (breakout).' },
    ],
    tip: 'Dos desviaciones estándar no garantizan que el 95% de los precios quede dentro de las bandas. El estrechamiento describe baja dispersión; no predice dirección ni asegura una ruptura.',
  },
  'ATR (14)': {
    fullName: 'Average True Range',
    description:
      'Mide la volatilidad promedio de las últimas 14 velas calculando el rango verdadero (máximo − mínimo, ajustado por gaps).',
    levels: [
      { color: 'text-red-400',   label: 'ATR > 5% del precio', desc: 'Rango reciente elevado según la escala orientativa de WaCapital; no implica mayor rentabilidad esperada.' },
      { color: 'text-amber-400', label: 'ATR > 2% y ≤ 5%', desc: 'Rango intermedio en esta escala; el nivel habitual varía por activo y duración de vela.' },
      { color: 'text-green-400', label: 'ATR ≤ 2%', desc: 'Rango reciente reducido en esta escala; no demuestra acumulación ni ausencia de riesgo.' },
    ],
    tip: 'ATR no indica dirección, solo magnitud. Muy útil para dimensionar posiciones y colocar stop-loss adaptativos.',
  },
  'ADX / DMI (14)': {
    fullName: 'Average Directional Index / Directional Movement Index',
    description: 'El ADX estima la fuerza de una tendencia; +DI y −DI muestran qué dirección domina. ADX por sí solo no indica si el precio subirá o bajará.',
    levels: [
      { color: 'text-slate-400', label: 'ADX < 20', desc: 'Tendencia débil o mercado lateral; la dirección del DMI puede ser poco fiable.' },
      { color: 'text-amber-400', label: 'ADX 20–25', desc: 'La tendencia puede estar desarrollándose; conviene buscar confirmación.' },
      { color: 'text-green-400', label: 'ADX ≥ 25', desc: 'Tendencia más marcada. +DI frente a −DI aporta el sentido, no una predicción.' },
    ],
    tip: 'Método de J. Welles Wilder. Los umbrales son reglas orientativas y pueden variar según activo y marco temporal.',
  },
  'Volumen / media 20': {
    fullName: 'Volumen relativo',
    description: 'Compara el volumen de la última vela con la media de las 20 velas anteriores, sin incluir la actual. Ayuda a contextualizar el movimiento, pero no aporta dirección por sí solo.',
    levels: [
      { color: 'text-green-400', label: 'Por encima de la media', desc: 'Participación relativa elevada en la última vela.' },
      { color: 'text-slate-400', label: 'Cerca de la media', desc: 'Volumen parecido al promedio reciente.' },
      { color: 'text-amber-400', label: 'Por debajo de la media', desc: 'Menor participación relativa en la última vela.' },
    ],
    tip: 'El volumen depende de la calidad de la fuente y de la sesión. No se incorpora al índice direccional para evitar tratarlo como señal de compra o venta.',
  },
};

// ── Data fetching hook ────────────────────────────────────────

function useAnalysis(asset, days = ANALYSIS_DAYS) {
  const [data, setData]       = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError]     = useState(null);

  useEffect(() => {
    if (!asset) return;
    let cancelled = false;

    async function load() {
      setLoading(true);
      setData(null);
      setError(null);
      try {
        const type   = getAnalysisType(asset);
        const result = await fetchAnalysis(asset.id, type, days);
        if (!cancelled) setData(result.analysis);
      } catch (err) {
        if (!cancelled) setError(err.message);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    load();
    return () => { cancelled = true; };
  }, [asset?.id,asset?.type,asset?.analysisType,days]);

  return { data, loading, error };
}

// ── Helpers ───────────────────────────────────────────────────


// ── Fear & Greed inline ───────────────────────────────────────
function FearGreedInline() {
  const [value, setValue] = useState(null);
  useEffect(() => {
    let cancelled=false;
      fetchFearGreed()
        .then(res => {
          const v = parseInt(res?.current?.value ?? res?.data?.[0]?.value);
          if (!cancelled && !isNaN(v)) setValue(v);
        })
        .catch(() => {});
    return ()=>{cancelled=true;};
  }, []);
  if (value === null) return <div className="h-16 flex items-center text-xs text-slate-500">Cargando...</div>;
  const colors =
    value <= 25 ? { text: 'text-red-400',    label: 'Miedo Extremo'   } :
    value <= 45 ? { text: 'text-orange-400', label: 'Miedo'           } :
    value <= 55 ? { text: 'text-yellow-400', label: 'Neutral'         } :
    value <= 75 ? { text: 'text-lime-400',   label: 'Codicia'         } :
                  { text: 'text-green-400',  label: 'Codicia Extrema' };
  return (
    <div className="flex flex-col items-center gap-1">
      <p className={`text-4xl font-bold font-mono leading-none ${colors.text}`}>{value}</p>
      <p className={`text-xs font-semibold ${colors.text}`}>{colors.label}</p>
    </div>
  );
}

// ── Gauge SVG (arc) ───────────────────────────────────────────
// ── Indicator info modal ──────────────────────────────────────

function InfoModal({ info, onClose }) {
  const overlayRef = useRef(null);

  useEffect(() => {
    function handler(e) {
      if (overlayRef.current === e.target) onClose();
    }
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [onClose]);

  // Close on Escape
  useEffect(() => {
    function handler(e) { if (e.key === 'Escape') onClose(); }
    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, [onClose]);

  return (
    <div
      ref={overlayRef}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm px-4"
    >
      <div className="w-full max-w-md bg-slate-800 border border-slate-700 rounded-xl shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-start justify-between px-5 py-4 border-b border-slate-700">
          <div>
            <p className="text-xs text-slate-500 font-medium uppercase tracking-wider">{info.fullName}</p>
            <h3 className="text-white font-semibold text-base mt-0.5">{info.shortName}</h3>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-white transition-colors p-1 rounded-lg hover:bg-slate-700 flex-shrink-0 ml-3"
          >
            <svg viewBox="0 0 20 20" className="w-5 h-5 fill-current">
              <path d="M6.28 5.22a.75.75 0 0 0-1.06 1.06L8.94 10l-3.72 3.72a.75.75 0 1 0 1.06 1.06L10 11.06l3.72 3.72a.75.75 0 1 0 1.06-1.06L11.06 10l3.72-3.72a.75.75 0 0 0-1.06-1.06L10 8.94 6.28 5.22Z" />
            </svg>
          </button>
        </div>

        <div className="px-5 py-4 space-y-4">
          {/* Description */}
          <p className="text-sm text-slate-300 leading-relaxed">{info.description}</p>

          {/* Levels */}
          <div className="space-y-2">
            {info.levels.map((lvl, i) => (
              <div key={i} className="bg-slate-900/60 rounded-lg p-2.5">
                <p className={`text-xs font-semibold ${lvl.color} mb-0.5`}>{lvl.label}</p>
                <p className="text-xs text-slate-400">{lvl.desc}</p>
              </div>
            ))}
          </div>

          {/* Tip */}
          <div className="flex gap-2.5 bg-brand-900/30 border border-brand-700/30 rounded-lg px-3 py-2.5">
            <svg viewBox="0 0 20 20" className="w-4 h-4 fill-brand-400 flex-shrink-0 mt-0.5">
              <path fillRule="evenodd" d="M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0Zm-7-4a1 1 0 1 1-2 0 1 1 0 0 1 2 0ZM9 9a.75.75 0 0 0 0 1.5h.253a.25.25 0 0 1 .244.304l-.459 2.066A1.75 1.75 0 0 0 10.747 15H11a.75.75 0 0 0 0-1.5h-.253a.25.25 0 0 1-.244-.304l.459-2.066A1.75 1.75 0 0 0 9.253 9H9Z" clipRule="evenodd" />
            </svg>
            <p className="text-xs text-slate-400 leading-relaxed">{info.tip}</p>
          </div>
        </div>
      </div>
    </div>
  );
}

// ── Indicator row ─────────────────────────────────────────────

function IndicatorRow({ name, value, included, groupKey, groupWeight, roleKey, label, onClick }) {
  const { t } = useTranslation();
  return (
    <button
      onClick={onClick}
      className="w-full grid grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)_auto_auto] sm:grid-cols-[7rem_minmax(5rem,auto)_auto_minmax(0,1fr)_1rem] items-center gap-2 sm:gap-3 py-2.5 px-2 rounded-lg border-b border-slate-700/30 last:border-0 hover:bg-slate-700/30 transition-colors group text-left"
    >
      <span className="min-w-0 text-xs font-medium text-slate-300 group-hover:text-white transition-colors">
        {name}
      </span>
      <span className="min-w-0 break-words text-[11px] sm:text-xs font-mono text-white">{value}</span>
      <span className={`max-w-40 text-[10px] sm:text-xs font-semibold px-2 py-0.5 rounded-full text-center leading-tight ${included ? 'bg-sky-900/30 text-sky-300 border border-sky-700/30' : 'bg-slate-700/50 text-slate-400 border border-slate-600/30'}`}>
        {included ? t('technical_group_weight', { group: t(`technical_component_${groupKey}`), weight: groupWeight }) : t(roleKey)}
      </span>
      <span className="text-xs text-slate-500 truncate hidden sm:block">{label}</span>
      {/* Info icon */}
      <svg viewBox="0 0 20 20" className="w-3.5 h-3.5 fill-slate-600 group-hover:fill-brand-400 flex-shrink-0 transition-colors ml-auto">
        <path fillRule="evenodd" d="M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0Zm-7-4a1 1 0 1 1-2 0 1 1 0 0 1 2 0ZM9 9a.75.75 0 0 0 0 1.5h.253a.25.25 0 0 1 .244.304l-.459 2.066A1.75 1.75 0 0 0 10.747 15H11a.75.75 0 0 0 0-1.5h-.253a.25.25 0 0 1-.244-.304l.459-2.066A1.75 1.75 0 0 0 9.253 9H9Z" clipRule="evenodd" />
      </svg>
    </button>
  );
}

function Skeleton() {
  return (
    <div className="animate-pulse space-y-2 p-4">
      <div className="h-3 bg-slate-700 rounded w-1/3" />
      <div className="h-20 bg-slate-700/60 rounded-xl mt-3" />
      <div className="space-y-2 mt-4">
        {[...Array(4)].map((_, i) => <div key={i} className="h-8 bg-slate-700/40 rounded" />)}
      </div>
    </div>
  );
}

// ── Main component ────────────────────────────────────────────

export function AnalysisPanel({ asset, days = ANALYSIS_DAYS, onAnalysis, provided, historyResult, historyLoading }) {
  const { t,i18n } = useTranslation();
  const fmtValue=v=>formatNumeric(v,i18n.language);
  const local=useAnalysis(provided?null:asset,days);
  const {data,loading,error}=provided??local;
  const [activeInfo, setActiveInfo]   = useState(null); // { shortName, ...INDICATOR_INFO }
  useEffect(()=>{onAnalysis?.({id:asset?.id,type:asset?.type,analysis:data,loading:loading||(!data&&!error),error});},[asset?.id,asset?.type,data,loading,error,onAnalysis]);

  if (loading) return (
    <div className="mt-3 bg-slate-800/50 border border-slate-700/30 rounded-xl overflow-hidden">
      <Skeleton />
    </div>
  );

  if (error) return (
    <div className="mt-3 bg-slate-800/50 border border-slate-700/30 rounded-xl p-4 space-y-1">
      <p className="text-xs text-red-400 text-center">{t('audit_analysis_error')}</p>
      <p className="text-xs text-slate-400 text-center">{t('audit_analysis_error_help')}</p>
    </div>
  );

  if (!data) return null;

  const { indicators, volatility, summary, meta } = data;

  const volumeRatio = indicators.volume?.ratio;
  const rows = [
    {
      name:   'RSI (14)',
      value:  fmtValue(indicators.rsi.current),
      included: true,
      groupKey: 'momentum', groupWeight: 35,
      label:  t('technical_rsi_row'),
    },
    {
      name:   'MACD (12/26/9)',
      value:  indicators.macd.current ? fmtValue(indicators.macd.current.histogram) : '—',
      included: true,
      groupKey: 'momentum', groupWeight: 35,
      label:  t('technical_macd_row'),
    },
    {
      name:   'EMA 20 / 50',
      value:  indicators.ema20.current != null
        ? `${fmtValue(indicators.ema20.current)} / ${fmtValue(indicators.ema50.current)}`
        : '—',
      included: true,
      groupKey: 'trend', groupWeight: 35,
      label:  t('technical_ema_row'),
    },
    {
      name:   'Bollinger (20)',
      value:  indicators.bollingerBands.current
        ? fmtValue(indicators.bollingerBands.current.middle)
        : '—',
      included: true,
      groupKey: 'structure', groupWeight: 20,
      label:  t('technical_bollinger_row'),
    },
    {
      name: 'ADX / DMI (14)',
      value: indicators.adx?.current
        ? `${fmtValue(indicators.adx.current.adx)} · +DI ${fmtValue(indicators.adx.current.pdi)} / −DI ${fmtValue(indicators.adx.current.mdi)}`
        : '—',
      included: true,
      groupKey: 'participation', groupWeight: 10,
      label: t('technical_adx_row'),
    },
    {
      name: 'Volumen / media 20',
      value: volumeRatio == null ? '—' : `${volumeRatio.toFixed(2)}×`,
      included: false,
      roleKey: 'technical_volume_role',
      label: t('technical_volume_row'),
    },
  ];

  function openInfo(shortName) {
    const info = INDICATOR_INFO[shortName];
    if (info) setActiveInfo({ shortName, ...info });
  }

  return (
    <>
      <div className="mt-3 bg-slate-800/50 border border-slate-700/30 rounded-xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-4 pt-3 pb-2 border-b border-slate-700/40">
          <h3 className="text-xs font-semibold text-slate-300 uppercase tracking-wider">
            {t('technical_analysis_title')}
          </h3>
          <span className="text-xs text-slate-500">
            {t('audit_analysis_bars',{count:meta.candleCount})} · <span translate="no">{asset.name}</span>
          </span>
        </div>

        <div className="p-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-4 items-stretch">

            {/* Card 1: Fear & Greed */}
            <div className="flex flex-col items-center justify-center bg-slate-900/60 border border-slate-700/40 rounded-xl px-3 py-4 gap-2">
              {asset?.type === 'crypto' && <p className="text-xs text-slate-400 uppercase tracking-wider font-semibold">Fear & Greed</p>}
              {asset?.type === 'crypto' && <FearGreedInline />}
              {asset?.type === 'crypto' && <p className="mt-1 text-center text-[11px] text-slate-400">{t('asset_crypto_scope')}</p>}
              {asset?.type !== 'crypto' && <AssetRangeContext asset={asset} historyResult={historyResult} historyLoading={historyLoading}/>}
            </div>

            {/* Composite technical score and its directional scale */}
            <div className="bg-slate-900/60 border border-slate-700/40 rounded-xl px-4 py-4">
              <p className="text-xs text-slate-400 uppercase tracking-wider mb-3 font-semibold">{t('technical_score_title')}</p>
              <ScoreGauge score={summary?.score10 ?? null} bias={summary?.bias ?? 'unavailable'} t={t} />
            </div>

          </div>

          <section className="mb-4 rounded-xl border border-slate-700/40 bg-slate-900/30 p-3" aria-labelledby="technical-components-title">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h4 id="technical-components-title" className="text-xs font-semibold uppercase tracking-wider text-slate-300">{t('technical_weighted_components')}</h4>
              <span className="text-[11px] text-slate-500">{t('technical_score_coverage')}: {summary?.coverage ?? 0}%</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-2">
              {['trend', 'momentum', 'structure', 'participation'].map(name => (
                <ComponentScore key={name} name={name} item={summary?.components?.[name]} t={t} />
              ))}
            </div>
          </section>

          <details className="mt-3 rounded-xl border border-slate-700/60 p-3"><summary className="min-h-10 cursor-pointer text-sm font-semibold text-sky-200">🔎 {t('ui_indicator_details')}</summary><div className="mt-3">
          <details className="mb-3 rounded-lg border border-slate-700/50 bg-slate-900/40 px-3 py-2 text-xs text-slate-400">
            <summary className="cursor-pointer font-medium text-slate-300">{t('technical_signal_method')}</summary>
            <p className="mt-2 leading-5">{t('technical_signal_method_details')}</p>
            <p className="mt-2 leading-5">{t('technical_score_context_indicators')}</p>
            <p className="mt-2 leading-5">
              {t('technical_method_sources')}{' '}
              <a className="text-sky-300 underline underline-offset-2" href="https://www.tradingview.com/support/solutions/43000502338-relative-strength-index-rsi/" target="_blank" rel="noreferrer">RSI</a>
              {' · '}
              <a className="text-sky-300 underline underline-offset-2" href="https://www.tradingview.com/support/solutions/43000502344-moving-average-convergence-divergence-macd-indicator/" target="_blank" rel="noreferrer">MACD</a>
              {' · '}
              <a className="text-sky-300 underline underline-offset-2" href="https://chartschool.stockcharts.com/table-of-contents/technical-indicators-and-overlays/technical-indicators/average-directional-index-adx" target="_blank" rel="noreferrer">ADX/DMI</a>
            </p>
          </details>

          {/* Indicators list below */}
          <p className="text-xs text-slate-500 mb-2 px-2">{t('technical_indicators_guide')}</p>
          {rows.map(row => (
            <IndicatorRow key={row.name} {...row} onClick={() => openInfo(row.name)} />
          ))}
          <IndicatorRow
            name="ATR (14)"
            value={fmtValue(indicators.atr.current)}
            included={false}
            roleKey="technical_atr_role"
            label={`${t('technical_atr_row')} · ${volatility.volatility === 'unknown' ? '—' : t(`technical_volatility_${volatility.volatility}`)}`}
            onClick={() => openInfo('ATR (14)')}
          />
          </div></details>
        </div>
      </div>

      {/* Info modal */}
      {activeInfo && (
        <InfoModal info={activeInfo} onClose={() => setActiveInfo(null)} />
      )}
    </>
  );
}
