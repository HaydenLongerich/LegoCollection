import { useDeferredValue, useMemo, useState } from 'react';
import {
  SPEED_CHAMPIONS_SORTS,
  SPEED_CHAMPIONS_VARIANTS,
  compareSpeedChampions,
  compareText,
  count,
  money,
  type GallerySet,
  type MissingSet,
  type SpeedChampionsSort,
} from '@brickledger/shared';
import { useMyCollection } from '../api/hooks';
import { SetImage } from '../components/SetImage';
import { Button, ErrorState, LabelledSelect, Loading, PageHeader, SearchInput } from '../components/ui';
import { SetDialog } from '../features/sets/SetDialog';

const VIEWS = ['Separate 6 & 8 stud', 'All together'] as const;
type View = (typeof VIEWS)[number];

type Dialog = { type: 'add'; prefill?: MissingSet } | { type: 'edit'; id: number };

interface Section {
  title: string;
  missing: boolean;
  owned: GallerySet[];
  absent: MissingSet[];
}

const sortable = (set: GallerySet) => ({
  name: set.title,
  year: set.year,
  parts: set.catalog_parts ?? 0,
  brand: set.brand ?? set.title,
});

function buildSections(owned: GallerySet[], missing: MissingSet[], view: View, sort: SpeedChampionsSort): Section[] {
  const separate = view !== 'All together';
  const compareCatalog = compareSpeedChampions(sort);
  const sections: Section[] = [];

  const missingGroups = separate
    ? SPEED_CHAMPIONS_VARIANTS.map((variant) => ({
        title: `Missing Speed Champions · ${variant}`,
        sets: missing.filter((set) => set.variant === variant),
      }))
    : [{ title: 'Missing Speed Champions', sets: missing }];
  for (const group of missingGroups) {
    if (group.sets.length) {
      sections.push({ title: group.title, missing: true, owned: [], absent: [...group.sets].sort(compareCatalog) });
    }
  }

  const groups = new Map<string, GallerySet[]>();
  for (const set of owned) {
    const theme = set.theme || 'Other';
    const title =
      separate && theme.toLowerCase() === 'speed champions' && set.variant ? `Speed Champions · ${set.variant}` : theme;
    groups.set(title, [...(groups.get(title) ?? []), set]);
  }
  const variantOrder = (title: string) => {
    const [prefix, variant] = title.split(' · ');
    if (prefix?.toLowerCase() !== 'speed champions') return [1, 0] as const;
    const index = SPEED_CHAMPIONS_VARIANTS.findIndex((name) => name.toLowerCase() === variant?.toLowerCase());
    return [0, index === -1 ? SPEED_CHAMPIONS_VARIANTS.length : index] as const;
  };
  const titles = [...groups.keys()].sort((a, b) => {
    const [groupA, orderA] = variantOrder(a);
    const [groupB, orderB] = variantOrder(b);
    return groupA - groupB || orderA - orderB || compareText(a, b);
  });
  for (const title of titles) {
    const sets = [...(groups.get(title) ?? [])];
    if (title.toLowerCase().startsWith('speed champions'))
      sets.sort((a, b) => compareCatalog(sortable(a), sortable(b)));
    else sets.sort((a, b) => compareText(a.title, b.title));
    sections.push({ title, missing: false, owned: sets, absent: [] });
  }
  return sections;
}

const matches = (needle: string, values: unknown[]) =>
  values.some((value) =>
    String(value ?? '')
      .toLowerCase()
      .includes(needle),
  );

export function MyCollectionPage() {
  const collection = useMyCollection();
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<SpeedChampionsSort>('Brand');
  const [view, setView] = useState<View>('Separate 6 & 8 stud');
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const needle = useDeferredValue(query.trim().toLowerCase());

  const sections = useMemo(() => {
    if (!collection.data) return [];
    const owned = collection.data.sets.filter(
      (set) => !needle || matches(needle, [set.set_number, set.title, set.theme, set.notes]),
    );
    const missing = collection.data.missing.filter(
      (set) => !needle || matches(needle, [set.set_number, set.name, set.theme, set.year, set.parts]),
    );
    return buildSections(owned, missing, view, sort);
  }, [collection.data, needle, view, sort]);

  const data = collection.data;
  const visibleOwned = sections.reduce((sum, section) => sum + section.owned.length, 0);
  const ratio = data && data.speedChampions.total ? data.speedChampions.owned / data.speedChampions.total : 0;
  const remaining = data ? data.speedChampions.total - data.speedChampions.owned : 0;

  return (
    <>
      <PageHeader
        eyebrow="Your personal collection"
        title="Your Collection"
        copy="Track your Speed Champions progress and browse the collection as a visual gallery."
      >
        <Button onClick={() => setDialog({ type: 'add' })}>+ Add a set</Button>
        {data ? (
          <div className="header-totals">
            <span>
              {count(data.totals.count)} SETS · {count(data.totals.built)} BUILT · {count(data.totals.pieces)} PIECES
            </span>
            <span className="header-totals__money">
              PAID {money(data.totals.paid)} · WORTH {money(data.totals.worth)}
            </span>
          </div>
        ) : null}
      </PageHeader>

      {collection.error ? <ErrorState error={collection.error} /> : null}
      {collection.isPending ? <Loading /> : null}
      {data ? (
        <>
          <section className="card progress-card" aria-label="Speed Champions completion">
            <div>
              <div className="eyebrow" style={{ color: 'var(--accent)' }}>
                Speed Champions completion
              </div>
              <div className="progress-card__value">
                {data.speedChampions.owned} / {data.speedChampions.total} sets
              </div>
              <div className="muted">
                {remaining ? `${remaining} remaining in the current catalogue` : 'Current catalogue complete'}
              </div>
            </div>
            <div className="progress-card__visual">
              <div className="progress-card__top">
                <span className="eyebrow" style={{ color: 'inherit' }}>
                  {count(data.speedChampions.built)} BUILT · {count(data.speedChampions.pieces)} OWNED PIECES
                </span>
                <span className="progress-card__percent">{(ratio * 100).toFixed(1)}%</span>
              </div>
              <div
                className="progress-bar"
                role="progressbar"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={Math.round(ratio * 100)}
                aria-label="Speed Champions completion"
              >
                <div className="progress-bar__fill" style={{ width: `${ratio * 100}%` }} />
              </div>
              <div className="variant-cells">
                {SPEED_CHAMPIONS_VARIANTS.map((variant) => (
                  <div key={variant} className="variant-cell">
                    <span className="eyebrow" style={{ fontSize: 10 }}>
                      {variant}
                    </span>
                    <strong>
                      {data.speedChampions.variants[variant].owned} / {data.speedChampions.variants[variant].total}
                    </strong>
                  </div>
                ))}
              </div>
            </div>
          </section>

          <div className="toolbar">
            <SearchInput label="Search collection" value={query} onChange={setQuery} className="toolbar__grow" />
            <LabelledSelect
              label="Speed Champions sort"
              value={sort}
              onChange={setSort}
              options={SPEED_CHAMPIONS_SORTS}
            />
            <LabelledSelect label="Speed Champions view" value={view} onChange={setView} options={VIEWS} />
            <span className="toolbar__count">
              {visibleOwned} of {data.sets.length} sets
            </span>
          </div>

          {sections.length === 0 ? (
            <div className="loading">No collection or missing sets match this search.</div>
          ) : null}
          {sections.map((section) => (
            <section key={section.title} className="gallery-section" aria-label={section.title}>
              <SectionHeader section={section} />
              <div className="gallery">
                {section.absent.map((set) => (
                  <MissingCard key={set.set_number} set={set} onAdd={() => setDialog({ type: 'add', prefill: set })} />
                ))}
                {section.owned.map((set) => (
                  <OwnedCard key={set.id} set={set} onEdit={() => setDialog({ type: 'edit', id: set.id })} />
                ))}
              </div>
            </section>
          ))}
        </>
      ) : null}

      {dialog?.type === 'edit' ? <SetDialog setId={dialog.id} onClose={() => setDialog(null)} /> : null}
      {dialog?.type === 'add' ? (
        <SetDialog
          onClose={() => setDialog(null)}
          initial={
            dialog.prefill
              ? {
                  set_number: dialog.prefill.set_number,
                  title: dialog.prefill.name,
                  theme: dialog.prefill.theme,
                  condition: 'Collection',
                  status: 'Keeping',
                }
              : { condition: 'Collection', status: 'Keeping' }
          }
        />
      ) : null}
    </>
  );
}

function SectionHeader({ section }: { section: Section }) {
  const sets = section.missing ? section.absent : section.owned;
  const pieces = section.missing
    ? section.absent.reduce((sum, set) => sum + set.parts, 0)
    : section.owned.reduce((sum, set) => sum + set.pieces, 0);
  return (
    <div className={`theme-header${section.missing ? ' theme-header--missing' : ''}`}>
      <span className="theme-header__bar" aria-hidden="true" />
      <h2 className="theme-header__title">{section.title}</h2>
      <span className={`chip ${section.missing ? 'chip--danger' : 'chip--accent'}`}>
        {sets.length} {sets.length === 1 ? 'SET' : 'SETS'}
      </span>
      {!section.missing ? (
        <span className="chip chip--ink">{count(section.owned.filter((set) => set.built).length)} BUILT</span>
      ) : null}
      <span className="chip">{count(pieces)} PIECES</span>
      {!section.missing ? (
        <>
          <span className="chip chip--accent">
            PAID {money(section.owned.reduce((sum, set) => sum + set.purchase_price * set.quantity, 0))}
          </span>
          <span className="chip chip--ink">
            WORTH {money(section.owned.reduce((sum, set) => sum + set.estimated_value * set.quantity, 0))}
          </span>
        </>
      ) : null}
      <span className="theme-header__line" aria-hidden="true" />
    </div>
  );
}

function OwnedCard({ set, onEdit }: { set: GallerySet; onEdit: () => void }) {
  return (
    <article className="set-card">
      <SetImage setNumber={set.set_number} available={set.has_image} alt={set.title} />
      <div className="set-card__body">
        <div className="set-card__top">
          <span>{set.set_number}</span>
          <span className={`chip ${set.built ? 'chip--built' : ''}`}>{set.built ? 'BUILT' : 'NOT BUILT'}</span>
        </div>
        <h3 className="set-card__title">{set.title}</h3>
        <div className="set-card__meta">
          {set.catalog_parts !== null
            ? `${set.year ?? '-'}  ·  ${set.catalog_parts} pieces`
            : 'Catalogue details unavailable'}
        </div>
        <div className="set-card__footer">
          <span>Paid {money(set.purchase_price)}</span>
          <Button variant="soft" small onClick={onEdit} aria-label={`Edit ${set.title}`}>
            Edit
          </Button>
        </div>
      </div>
    </article>
  );
}

function MissingCard({ set, onAdd }: { set: MissingSet; onAdd: () => void }) {
  return (
    <article className="set-card set-card--missing">
      <SetImage setNumber={set.set_number} available={set.has_image} alt={set.name} />
      <div className="set-card__body">
        <div className="set-card__top">
          <span>{set.set_number}</span>
          <span className="chip chip--danger">MISSING</span>
        </div>
        <h3 className="set-card__title">{set.name}</h3>
        <div className="set-card__meta">
          {set.year ?? '-'} · {set.parts} pieces
        </div>
        <div className="set-card__footer">
          <span className="set-card__missing-label">NOT IN COLLECTION</span>
          <Button small onClick={onAdd} aria-label={`Add ${set.name}`}>
            + Add
          </Button>
        </div>
      </div>
    </article>
  );
}
