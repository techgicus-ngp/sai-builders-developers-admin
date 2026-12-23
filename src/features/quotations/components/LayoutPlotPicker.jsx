import { useEffect, useMemo, useRef, useState } from 'react';
import Eyebrow from '@/components/ui/Eyebrow';
import { fetchMap, listMaps, searchPlots } from '@/services/mapService';
import { filterAndSortPlots, plotNoKey } from '@/utils/plot';
import { plainFmt } from '@/theme/quotationTokens';

/**
 * Search or pick a plot from the available layouts in the Bright Sai Builders theme.
 * Calls onSelect({ mapId, mapName, plot, rates }) and onClear().
 *
 * onlyAvailable - hide every plot that is not Available (Booked, Token,
 * Agreement, Sold…). The booking form uses it; quotations show all plots.
 */
const isAvailable = (plot) => String(plot.status || 'Available').trim().toLowerCase() === 'available';

export default function LayoutPlotPicker({
  selected, onSelect, onClear, onlyAvailable = false,
}) {
  const [maps, setMaps] = useState([]);
  const [layoutId, setLayoutId] = useState('');
  const [layoutData, setLayoutData] = useState(null);
  const [loadingLayout, setLoadingLayout] = useState(false);

  const [query, setQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [matches, setMatches] = useState(null);
  const [error, setError] = useState('');

  const mapCacheRef = useRef(new Map());

  useEffect(() => {
    let live = true;
    listMaps()
      .then((list) => {
        if (!live) return;
        setMaps(list);
      })
      .catch(() => {
        /* Layouts are optional; manual entry remains available. */
      });
    return () => { live = false; };
  }, []);

  const loadLayout = async (id) => {
    setLayoutId(id);
    setMatches(null);
    setError('');
    if (!id) {
      setLayoutData(null);
      return;
    }
    if (mapCacheRef.current.has(id)) {
      setLayoutData(mapCacheRef.current.get(id));
      return;
    }
    setLoadingLayout(true);
    try {
      const m = await fetchMap(id);
      if (m) mapCacheRef.current.set(id, m);
      setLayoutData(m);
    } catch (e) {
      setError(e?.message || 'Could not load layout plots.');
      setLayoutData(null);
    } finally {
      setLoadingLayout(false);
    }
  };

  const layoutPlots = useMemo(() => {
    if (!layoutData?.plots) return [];
    const plots = onlyAvailable ? layoutData.plots.filter(isAvailable) : layoutData.plots;
    return filterAndSortPlots(plots, {
      search: '',
      status: 'All',
      category: 'All',
      sortBy: 'plotNo',
      rates: layoutData.categoryRates ?? {},
    });
  }, [layoutData, onlyAvailable]);

  const pick = (hit) => {
    setMatches(null);
    setError('');
    onSelect(hit);
  };

  const handleSearch = async () => {
    const q = query.trim();
    if (!q) return;
    setError('');

    if (layoutData) {
      const key = plotNoKey(q);
      const exact = layoutPlots.filter((p) => plotNoKey(p.plotNo) === key);
      const list = exact.length
        ? exact
        : layoutPlots.filter((p) => p.plotNo.toLowerCase().includes(q.toLowerCase()));
      const hits = list.map((plot) => ({
        mapId: layoutData.id,
        mapName: layoutData.name,
        rates: layoutData.categoryRates ?? {},
        plot,
      }));
      setMatches(hits);
      if (hits.length === 1) pick(hits[0]);
      return;
    }

    setSearching(true);
    try {
      const found = await searchPlots(q);
      const hits = onlyAvailable ? found.hits.filter((h) => isAvailable(h.plot)) : found.hits;
      const enriched = await Promise.all(hits.map(async (h) => {
        let m = mapCacheRef.current.get(h.mapId);
        if (!m) {
          m = await fetchMap(h.mapId).catch(() => null);
          if (m) mapCacheRef.current.set(h.mapId, m);
        }
        return { ...h, rates: m?.categoryRates ?? {} };
      }));
      setMatches(enriched);
      if (enriched.length === 1) pick(enriched[0]);
    } catch (e) {
      setError(e?.message || 'Could not search plots.');
    } finally {
      setSearching(false);
    }
  };

  const handlePlotDropdown = (e) => {
    const srNo = e.target.value;
    if (!srNo || !layoutData) return;
    const found = layoutPlots.find((p) => String(p.srNo) === srNo);
    if (!found) return;
    pick({
      mapId: layoutData.id,
      mapName: layoutData.name,
      rates: layoutData.categoryRates ?? {},
      plot: found,
    });
  };

  const clear = () => {
    setQuery('');
    setMatches(null);
    setError('');
    onClear();
  };

  return (
    <div className="qm-picker">
      {selected ? (
        <div className="qm-selected-plot">
          <div>
            <strong>Plot {selected.plot.plotNo} · {selected.mapName}</strong>
            <small>
              {plainFmt.format(Math.round(selected.plot.areaSqFt || 0))} sq ft
              {selected.plot.category ? ` · ${selected.plot.category}` : ''}
              {selected.plot.status ? ` · ${selected.plot.status}` : ''}
            </small>
          </div>
          <button type="button" onClick={clear} className="qm-clear-btn">
            Change
          </button>
        </div>
      ) : (
        <>
          <div className="qm-grid">
            <label className="qm-field">
              <Eyebrow style={{ marginBottom: 5 }}>Available layout</Eyebrow>
              <select
                className="qm-input"
                value={layoutId}
                onChange={(e) => loadLayout(e.target.value)}
              >
                <option value="">All layouts ({maps.length})</option>
                {maps.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name} ({m.plotCount} plots)
                  </option>
                ))}
              </select>
            </label>

            {layoutId && (
              <label className="qm-field">
                <Eyebrow style={{ marginBottom: 5 }}>
                  {loadingLayout ? 'Loading plots…' : `${onlyAvailable ? 'Available plots' : 'Select plot'} (${layoutPlots.length})`}
                </Eyebrow>
                <select
                  className="qm-input"
                  value=""
                  disabled={loadingLayout || layoutPlots.length === 0}
                  onChange={handlePlotDropdown}
                >
                  <option value="">
                    {loadingLayout ? 'Loading…' : 'Choose a plot…'}
                  </option>
                  {layoutPlots.map((p) => (
                    <option key={`${p.srNo}-${p.plotNo}`} value={String(p.srNo)}>
                      Plot {p.plotNo} · {plainFmt.format(Math.round(p.areaSqFt || 0))} sq ft · {p.status}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>

          <div className="qm-field">
            <Eyebrow style={{ marginBottom: 5 }}>Or search plot number</Eyebrow>
            <div className="qm-picker-row">
              <input
                className="qm-input"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleSearch();
                  }
                }}
                placeholder="Enter plot no. (e.g. 12)"
                inputMode="search"
              />
              <button
                type="button"
                className="qm-picker-btn"
                onClick={handleSearch}
                disabled={searching || !query.trim()}
              >
                {searching ? '…' : 'Search'}
              </button>
            </div>
          </div>

          {error && <div className="qm-error" style={{ marginTop: 0 }}>{error}</div>}

          {matches && matches.length === 0 && (
            <div className="qm-picker-hint">
              No {onlyAvailable ? 'available ' : ''}plot matching “{query}” found{layoutData ? ` in ${layoutData.name}` : ' in available layouts'}.
            </div>
          )}

          {matches && matches.length > 1 && (
            <div className="qm-matches">
              <div className="qm-picker-hint">
                {matches.length} matching plots found — choose one:
              </div>
              {matches.map((m) => (
                <button
                  type="button"
                  key={`${m.mapId}-${m.plot.srNo}-${m.plot.plotNo}`}
                  className="qm-match"
                  onClick={() => pick(m)}
                >
                  <span>
                    <strong>Plot {m.plot.plotNo}</strong> · {m.mapName}
                  </span>
                  <small>
                    {plainFmt.format(Math.round(m.plot.areaSqFt || 0))} sq ft · {m.plot.status}
                  </small>
                </button>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
