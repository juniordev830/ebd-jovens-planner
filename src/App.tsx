import { useEffect, useRef, useState } from 'react';
import type { ChangeEvent, FormEvent } from 'react';
import { filterLessonList, newLesson, parseStoredLessons, quarterSummary, printSections, stages, timeUsed, validLesson } from './lesson.ts';
import type { Lesson, LessonStatusFilter } from './lesson.ts';
import { useLocalState } from './storage.ts';
import { decodeBackup, makeBackup, maxBackupBytes, newBackupLessons, planBackupImport } from './backup.ts';
import ArchivePanel from './ArchivePanel.tsx';

const now = new Date();
const thisQuarter = now.getFullYear() + '-0' + (Math.floor(now.getMonth() / 3) + 1);
const today = [now.getFullYear(), now.getMonth() + 1, now.getDate()].map(value => String(value).padStart(2, '0')).join('-');
const quarterLabel = (code: string) => Number(code.slice(5)) + 'º trimestre de ' + code.slice(0, 4);

export default function App() {
  const [lessons, setLessons, storageError, storageBlocked, restoreStorage, storageSaving] =
    useLocalState<Lesson[]>('ebd-v1', [], parseStoredLessons);
  const [quarter, setQuarter] = useState(thisQuarter);
  const [lessonQuery, setLessonQuery] = useState('');
  const [lessonStatus, setLessonStatus] = useState<LessonStatusFilter>('all');
  const [lessonFrom, setLessonFrom] = useState('');
  const [lessonTo, setLessonTo] = useState('');
  const [draft, setDraft] = useState(() => newLesson(today, thisQuarter));
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [exporting, setExporting] = useState(false);
  const [pdfError, setPdfError] = useState<{ lessonId: string; message: string } | null>(null);
  const [printLesson, setPrintLesson] = useState<Lesson | null>(null);
  const printAction = useRef<HTMLButtonElement>(null);
  const printTrigger = useRef<HTMLButtonElement | null>(null);
  useEffect(() => { if (printLesson) printAction.current?.focus(); }, [printLesson]);
  const [removeId, setRemoveId] = useState('');
  const [pendingBackup, setPendingBackup] = useState<Lesson[] | null>(null);
  const [backupError, setBackupError] = useState('');
  const [backupMessage, setBackupMessage] = useState('');
  const [readingBackup, setReadingBackup] = useState(false);
  const summary = quarterSummary(lessons, quarter);
  const backupPreview = pendingBackup === null ? null : planBackupImport(lessons, pendingBackup);
  const hasLessonFilters = Boolean(lessonQuery || lessonStatus !== 'all' || lessonFrom || lessonTo);
  const invalidLessonPeriod = Boolean(lessonFrom && lessonTo && lessonFrom > lessonTo);
  const visibleLessons = filterLessonList(summary.lessons, lessonQuery, lessonStatus, { from: lessonFrom, to: lessonTo });
  const listMessage = invalidLessonPeriod ? 'A data inicial não pode ser posterior à final.'
    : !summary.lessons.length ? 'Cadastre a primeira lição para iniciar o planejamento.'
    : !visibleLessons.length ? 'Nenhuma lição corresponde ao filtro.'
    : visibleLessons.length === 1 ? '1 lição nesta lista.' : visibleLessons.length + ' lições nesta lista.';
  const remaining = draft.duration - timeUsed(draft);

  function change<K extends keyof Lesson>(key: K, value: Lesson[K]) {
    setDraft(previous => ({ ...previous, [key]: value }));
    setError('');
    setMessage('');
  }

  function edit(lesson: Lesson) {
    setDraft(lesson);
    setError('');
    setMessage('');
    setRemoveId('');
  }

  function save(event: FormEvent) {
    event.preventDefault();
    const validation = validLesson(draft);
    if (validation) {
      setError(validation);
      return;
    }
    const saved = { ...draft, title: draft.title.trim(), theme: draft.theme.trim(), id: draft.id || crypto.randomUUID() };
    setLessons(previous => [...previous.filter(lesson => lesson.id !== saved.id), saved]);
    setDraft(saved);
    setPdfError(previous => previous?.lessonId === saved.id ? null : previous);
    setQuarter(saved.quarter);
    setMessage('Lição salva.');
  }

  async function exportPdf(lesson: Lesson) {
    setExporting(true);
    setPdfError(null);
    try {
      const { createLessonPdf } = await import('./pdf.ts');
      const bytes = await createLessonPdf(lesson);
      const file = new Blob([new Uint8Array(bytes)], { type: 'application/pdf' });
      const url = URL.createObjectURL(file);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'plano-ebd-' + lesson.date + '.pdf';
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (error) {
      setPdfError({ lessonId: lesson.id, message: error instanceof Error && error.message === 'PDF_UNSUPPORTED_TEXT'
        ? 'O download direto não suporta alguns caracteres desta lição. Use Imprimir / salvar PDF para conferir o texto no navegador ou exporte o backup JSON.'
        : 'Não foi possível gerar o PDF. Tente novamente.' });
    } finally {
      setExporting(false);
    }
  }

  function downloadBackup(selectedLessons: Lesson[], selectedQuarter?: string, filtered = false) {
    setBackupMessage('');
    const file = new Blob([makeBackup(selectedLessons)], { type: 'application/json' });
    if (file.size > maxBackupBytes) {
      setBackupError('O backup excede o limite de 5 MB.');
      return;
    }
    const url = URL.createObjectURL(file);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'backup-ebd-' + (selectedQuarter ? selectedQuarter + '-' : '') + (filtered ? 'filtradas-' : '') + today + '.json';
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    setBackupError('');
    setBackupMessage('Backup exportado.');
  }

  async function selectBackup(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = '';
    if (!file) return;
    setPendingBackup(null);
    setBackupMessage('');
    setBackupError('');
    if (file.size > maxBackupBytes) {
      setBackupError('Escolha um backup de até 5 MB.');
      return;
    }
    setReadingBackup(true);
    try {
      setPendingBackup(decodeBackup(await file.arrayBuffer()));
    } catch {
      setBackupError('Backup inválido. Escolha um arquivo JSON exportado pelo Planejador.');
    } finally {
      setReadingBackup(false);
    }
  }

  function confirmBackup() {
    if (!pendingBackup || !backupPreview || (storageBlocked && !pendingBackup.length)) return;
    const { additions, identical, conflicts } = backupPreview;
    if (additions.length) {
      setLessons(current => {
        const fresh = newBackupLessons(current, pendingBackup);
        return fresh.length ? [...current, ...fresh] : current;
      });
      if (storageBlocked) restoreStorage();
      setQuarter(additions[0].quarter);
    }
    setPendingBackup(null);
    setBackupMessage(
      `Adicionadas: ${additions.length} · Idênticas: ${identical} · Em conflito: ${conflicts}. ` +
      (!additions.length ? 'Nenhuma gravação foi feita.'
        : storageBlocked ? 'Os dados ilegíveis foram substituídos pelas lições do backup nesta sessão.'
          : 'As lições locais foram mantidas.')
    );
  }

  return <>
  {printLesson && <section className="print-preview" aria-labelledby="print-title">
    <div className="print-controls panel stack">
      <p>Confira a lição antes de imprimir ou escolher “Salvar como PDF” no navegador.
        A aparência e os caracteres disponíveis dependem das fontes instaladas. O backup JSON preserva o texto integral.</p>
      <div className="row">
        <button type="button" className="primary" ref={printAction} onClick={() => window.print()}>Abrir impressão</button>
        <button type="button" onClick={() => {
          setPrintLesson(null);
          requestAnimationFrame(() => {
            const trigger = printTrigger.current;
            if (trigger?.isConnected) trigger.focus();
            else document.getElementById('licoes')?.focus();
            printTrigger.current = null;
          });
        }}>Voltar ao planejamento</button>
      </div>
    </div>
    <article className="print-sheet" lang="pt-BR">
      <p>Escola Bíblica Dominical · Jovens</p>
      <h2 id="print-title" dir="auto">{printLesson.title}</h2>
      {printSections(printLesson).map(([heading, value]) => <section key={heading}>
        <h3>{heading}</h3>
        <p dir="auto">{value}</p>
      </section>)}
    </article>
  </section>}

  <div className="split" hidden={Boolean(printLesson)}>
    <section className="panel stack" id="planejar" tabIndex={-1}>
      <div className="row between"><h2>{draft.id ? 'Editar lição' : 'Nova lição'}</h2>
        {draft.id && <button onClick={() => edit(newLesson(today, quarter))}>Nova lição</button>}
      </div>
      <form onSubmit={save} className="form">
        <div className="two collapse">
          <label>Título<input required maxLength={100} value={draft.title} onChange={e => change('title', e.target.value)} /></label>
          <label>Tema<input required maxLength={110} value={draft.theme} onChange={e => change('theme', e.target.value)} /></label>
          <label>Trimestre<input required pattern="[0-9]{4}-0[1-4]" placeholder="2026-04" value={draft.quarter} onChange={e => change('quarter', e.target.value)} /></label>
          <label>Data da aula<input required type="date" value={draft.date} onChange={e => change('date', e.target.value)} /></label>
        </div>
        <label>Objetivos pedagógicos<textarea required maxLength={4000} value={draft.objectives} onChange={e => change('objectives', e.target.value)} /></label>
        <label>Referências bíblicas<input required maxLength={400} placeholder="Ex.: João 15:1–8" value={draft.references} onChange={e => change('references', e.target.value)} /></label>
        <fieldset className="panel form lesson-time">
          <legend>Distribuição do tempo</legend>
          <label>Duração total (min)<input required type="number" min={15} max={240} value={draft.duration} onChange={e => change('duration', Number(e.target.value))} /></label>
          <div className="two">
            {stages.map(([key, label]) => <label key={key}>{label} (min)<input required type="number" min={0} max={240} value={draft[key]} onChange={e => change(key, Number(e.target.value))} /></label>)}
          </div>
          <p className={remaining < 0 ? 'error' : 'muted'} aria-live="polite">{remaining < 0 ? 'Excesso de ' + -remaining : remaining + ' livre(s) de ' + draft.duration} min.</p>
        </fieldset>
        <label>Roteiro<textarea maxLength={8000} value={draft.outline} onChange={e => change('outline', e.target.value)} /></label>
        <label>Perguntas para discussão<textarea maxLength={4000} value={draft.questions} onChange={e => change('questions', e.target.value)} /></label>
        <label className="check"><input type="checkbox" checked={draft.taught} onChange={e => change('taught', e.target.checked)} /> Aula ministrada</label>
        {(error || storageError) && <p className="error" role="alert">{error || storageError}</p>}
        {message && <p role="status">{storageError ? 'Lição atualizada nesta sessão.' : storageSaving ? 'Aguardando armazenamento local…' : message}</p>}
        <button className="primary">Salvar lição</button>
      </form>
    </section>
    <aside className="stack">
      <ArchivePanel lessons={lessons} quarter={quarter} onImport={lesson => {
        setLessons(current => current.some(item => item.id === lesson.id) ? current : [...current, lesson]);
      }} />
      <section className="panel stack" id="acompanhamento" tabIndex={-1}>
        <h2>Acompanhamento</h2>
        <label>Filtrar trimestre<select value={quarter} onChange={e => setQuarter(e.target.value)}>
          {[...new Set([thisQuarter, ...lessons.map(lesson => lesson.quarter)])].sort().reverse().map(code => <option key={code} value={code}>{quarterLabel(code)}</option>)}
        </select></label>
        <div className="three">
          <div className="stat">Lições<strong>{summary.planned}</strong></div>
          <div className="stat">Ministradas<strong>{summary.taught}</strong></div>
          <div className="stat">Minutos<strong>{summary.minutes}</strong></div>
        </div>
      </section>
      <section className="panel stack">
        <h2>Backup das lições</h2>
        <button type="button" onClick={() => downloadBackup(lessons)} disabled={!lessons.length}>Baixar backup JSON</button>
        <button type="button" onClick={() => downloadBackup(summary.lessons, quarter)} disabled={!summary.lessons.length}>Baixar backup do trimestre</button>
        <p className="muted">Trimestre do backup parcial: {quarterLabel(quarter)}.</p>
        <label>Arquivo de backup<input type="file" accept=".json,application/json" disabled={readingBackup} onChange={selectBackup} /></label>
        {pendingBackup && backupPreview && <>
          <p role="status">Novas: {backupPreview.additions.length} · Idênticas: {backupPreview.identical} · Em conflito: {backupPreview.conflicts}.</p>
          {!storageBlocked && <p>As lições locais existentes serão mantidas.</p>}
          {!backupPreview.additions.length && <p>Nada será gravado.</p>}
          {storageBlocked && backupPreview.additions.length > 0 && <p>Importar substitui os dados locais que o navegador não conseguiu abrir.</p>}
          <div className="row">
            <button type="button" onClick={confirmBackup} disabled={storageBlocked && !pendingBackup.length}>Importar lições</button>
            <button type="button" onClick={() => setPendingBackup(null)}>Cancelar</button>
          </div>
        </>}
        {backupError && <p role="alert" className="error">{backupError}</p>}
        {backupMessage && <p role="status">{storageError ? backupMessage + ' Confira o aviso sobre o armazenamento local.' : storageSaving ? backupMessage + ' Aguardando armazenamento local…' : backupMessage}</p>}
      </section>
      <section className="panel stack" id="licoes" tabIndex={-1}>
        <h2>Lições do trimestre</h2>
        <label>Buscar lições por título, tema ou referência<input type="search" value={lessonQuery}
          onChange={e => {
            setLessonQuery(e.target.value);
            setRemoveId('');
          }} /></label>
        <label>Filtrar situação das lições<select value={lessonStatus} onChange={e => {
          setLessonStatus(e.target.value as LessonStatusFilter);
          setRemoveId('');
        }}>
          <option value="all">Todas</option>
          <option value="planned">Planejadas</option>
          <option value="taught">Ministradas</option>
        </select></label>
        <div className="two collapse">
          <label>Data inicial das lições<input type="date" value={lessonFrom} onChange={e => {
            setLessonFrom(e.target.value);
            setRemoveId('');
          }} /></label>
          <label>Data final das lições<input type="date" value={lessonTo} onChange={e => {
            setLessonTo(e.target.value);
            setRemoveId('');
          }} /></label>
        </div>
        <button type="button" className="quiet" aria-disabled={!hasLessonFilters} onClick={() => {
          if (!hasLessonFilters) return;
          setLessonQuery('');
          setLessonStatus('all');
          setLessonFrom('');
          setLessonTo('');
          setRemoveId('');
        }}>Limpar filtros</button>
        <p className={invalidLessonPeriod ? 'error' : 'muted'} role="status">{listMessage}</p>
        <button type="button" onClick={() => downloadBackup(visibleLessons, quarter, true)} disabled={!visibleLessons.length}>Baixar backup das lições exibidas</button>
        {!!visibleLessons.length && <p className="muted" id="pdf-format">O PDF direto usa fontes padrão do leitor e margens conservadoras. Confira os glifos; para Unicode ou outra apresentação, use Imprimir / salvar PDF.</p>}
        <ul className="list">{visibleLessons.map(lesson => <li className="subtle stack" key={lesson.id}>
          <div><strong>{lesson.title}</strong><p className="muted">{lesson.date.split('-').reverse().join('/')} · {lesson.taught ? 'Ministrada' : 'Planejada'}</p></div>
          <div className="row">
            <button onClick={() => edit(lesson)}>Editar</button>
            <button aria-describedby="pdf-format" disabled={exporting} onClick={() => void exportPdf(lesson)}>{exporting ? 'Gerando…' : 'Baixar PDF'}</button>
            <button type="button" onClick={event => { printTrigger.current = event.currentTarget; setPrintLesson(lesson); }}>Imprimir / salvar PDF</button>
            {removeId === lesson.id ? <>
              <button className="danger" onClick={() => {
                setLessons(previous => previous.filter(item => item.id !== lesson.id));
                if (draft.id === lesson.id) edit(newLesson(today, quarter));
                setRemoveId('');
                if (!summary.lessons.some(item => item.id !== lesson.id)) setQuarter(thisQuarter);
              }}>Confirmar exclusão</button>
              <button onClick={() => setRemoveId('')}>Cancelar</button>
            </> : <button className="quiet danger" onClick={() => setRemoveId(lesson.id)}>Excluir</button>}
          </div>
          {pdfError?.lessonId === lesson.id && <p className="error" role="alert">{pdfError.message}</p>}
        </li>)}</ul>
      </section>
    </aside>
  </div></>;
}
