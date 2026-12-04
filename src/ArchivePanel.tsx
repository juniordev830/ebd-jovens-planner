import { useRef, useState } from 'react';
import type { Lesson } from './lesson.ts';
import { getArchivedLesson, listArchivedLessons, saveArchivedLesson } from './archive.ts';
import type { ArchivedLesson, ArchivePage } from './archive.ts';

type Props = { lessons: Lesson[]; quarter: string; onImport: (lesson: Lesson) => void };

export default function ArchivePanel({ lessons, quarter, onImport }: Props) {
  const [token, setToken] = useState('');
  const [page, setPage] = useState<ArchivePage | null>(null);
  const [loadedQuarter, setLoadedQuarter] = useState('');
  const [selected, setSelected] = useState('');
  const [pending, setPending] = useState<{ local: Lesson; server: ArchivedLesson } | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const generation = useRef(0);
  const active = page && loadedQuarter === quarter ? page : null;
  const selectedLesson = lessons.find(item => item.id === selected && item.quarter === quarter);
  const review = pending && selectedLesson === pending.local ? pending.server : null;

  async function load(number = 1) {
    const current = ++generation.current;
    setPending(null); setBusy(true); setError(''); setMessage('');
    try {
      const response = await listArchivedLessons(token, quarter, number);
      if (current !== generation.current) return;
      setPage(response); setLoadedQuarter(quarter);
    } catch (reason) {
      if (current === generation.current) setError(reason instanceof Error ? reason.message : 'Falha ao consultar o arquivo.');
    } finally { if (current === generation.current) setBusy(false); }
  }

  async function save(confirmed: ArchivedLesson | null = null) {
    if (busy || !selectedLesson || !active) return;
    const lesson = selectedLesson;
    const current = ++generation.current;
    setPending(null); setBusy(true); setError(''); setMessage('');
    try {
      if (!confirmed) {
        const existing = await getArchivedLesson(token, lesson.id);
        if (current !== generation.current) return;
        if (existing) {
          setPending({ local: lesson, server: existing });
          return;
        }
      }
      await saveArchivedLesson(token, lesson, confirmed?.revision ?? 0);
      if (current !== generation.current) return;
      setMessage('Lição salva no arquivo do servidor.');
      try {
        const response = await listArchivedLessons(token, quarter, active.meta.current_page);
        if (current === generation.current) setPage(response);
      } catch {
        if (current === generation.current) setError('A lista não foi atualizada. Consulte o trimestre novamente.');
      }
    } catch (reason) {
      if (current === generation.current) setError(reason instanceof Error ? reason.message : 'Falha ao salvar a lição.');
    } finally { if (current === generation.current) setBusy(false); }
  }

  function disconnect() {
    generation.current++; setPending(null); setToken(''); setPage(null); setBusy(false); setError(''); setMessage('');
  }

  return <section className="panel stack" aria-labelledby="archive-title">
    <h2 id="archive-title">Arquivo no servidor <span className="muted">(opcional)</span></h2>
    <p>Guarde uma cópia das lições no seu servidor. As lições deste navegador continuam disponíveis e o envio é feito somente ao clicar em salvar.</p>
    <label>Token de acesso<input type="password" value={token} autoComplete="off" spellCheck={false} disabled={busy}
      onChange={event => { generation.current++; setToken(event.target.value); setPending(null); setPage(null); setMessage(''); setError(''); }} /></label>
    <p className="muted">O token fica apenas nesta sessão e é apagado ao desconectar ou fechar a página.</p>
    <div className="row">
      <button type="button" disabled={busy || token.length < 32} onClick={() => void load()}>Consultar trimestre</button>
      <button type="button" onClick={disconnect} disabled={!token}>Desconectar</button>
    </div>
    {active && <>
      <p role="status">{active.meta.total} lição(ões) no arquivo deste trimestre.</p>
      <label>Lição local para arquivar<select value={selected} onChange={event => { setPending(null); setSelected(event.target.value); }} disabled={busy}>
        <option value="">Selecione uma lição salva</option>
        {lessons.filter(lesson => lesson.quarter === quarter).map(lesson => <option key={lesson.id} value={lesson.id}>{lesson.title}</option>)}
      </select></label>
      <button type="button" disabled={busy || !selectedLesson || !!review} onClick={() => void save()}>Salvar cópia no servidor</button>
      {review && <div role="group" aria-labelledby="archive-review" className="stack">
        <p id="archive-review" role="status">Substituir a versão {review.revision} de “{review.lesson.title}” ({review.lesson.quarter}) pela cópia deste navegador?</p>
        <div className="row">
          <button type="button" onClick={() => void save(review)}>Confirmar substituição</button>
          <button type="button" onClick={() => setPending(null)}>Cancelar substituição</button>
        </div>
      </div>}
      <ul className="list">{active.data.map(record => <li key={record.lesson.id} className="subtle stack">
        <strong>{record.lesson.title}</strong><span className="muted">{record.lesson.date} · versão {record.revision}</span>
        <button type="button" disabled={busy || lessons.some(lesson => lesson.id === record.lesson.id)} onClick={() => {
          onImport(record.lesson); setMessage('Lição adicionada neste navegador.');
        }}>{lessons.some(lesson => lesson.id === record.lesson.id) ? 'Já existe neste navegador' : 'Adicionar neste navegador'}</button>
      </li>)}</ul>
      <div className="row">
        <button type="button" disabled={busy || active.meta.current_page <= 1} onClick={() => void load(active.meta.current_page - 1)}>Anterior</button>
        <span>{active.meta.current_page} de {active.meta.last_page}</span>
        <button type="button" disabled={busy || active.meta.current_page >= active.meta.last_page} onClick={() => void load(active.meta.current_page + 1)}>Próxima</button>
      </div>
    </>}
    {busy && <p role="status">Acessando o arquivo…</p>}
    {error && <p role="alert" className="error">{error}</p>}
    {message && <p role="status">{message}</p>}
  </section>;
}
