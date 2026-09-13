import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, Copy, RefreshCw, ThumbsUp, ThumbsDown, X } from 'lucide-react';
import { toast } from 'sonner';
import { apiService } from '@/services/api';

const ACTION_LABEL = {
  thumbs_up: 'Feedback positivo registrado',
  thumbs_down: 'Feedback negativo registrado',
  regenerate: 'Solicitação de regeneração registrado',
};

const NEGATIVE_TAGS = [
  { id: 'incorrect', label: 'Resposta incorreta' },
  { id: 'outdated', label: 'Informação desatualizada' },
  { id: 'off_topic', label: 'Não respondeu à pergunta' },
  { id: 'unclear', label: 'Resposta confusa' },
  { id: 'inappropriate', label: 'Conteúdo inadequado' },
  { id: 'other', label: 'Outro motivo' },
];

const COMMENT_MAX = 500;
const POP_W = 360;
const POP_FALLBACK_H = 280;
const POP_GAP = 8;
const VIEWPORT_PAD = 16;

export function MessageActions({
  text,
  onRegenerate,
  canRegenerate,
  agentId,
  sessionId,
  messageRef,
  userPrompt,
  feedback,
  onFeedbackChange,
}) {
  const [copied, setCopied] = useState(false);
  const [showCommentForm, setShowCommentForm] = useState(false);
  const [selectedTags, setSelectedTags] = useState([]);
  const [comment, setComment] = useState('');
  const [submittingComment, setSubmittingComment] = useState(false);
  const [popPos, setPopPos] = useState({ top: 0, left: 0, placeAbove: false });
  const [pendingDownId, setPendingDownId] = useState(null);
  const buttonDownRef = useRef(null);
  const popoverRef = useRef(null);

  const computePosition = useCallback(() => {
    const btn = buttonDownRef.current;
    if (!btn) return;
    const rect = btn.getBoundingClientRect();
    const popH = popoverRef.current?.offsetHeight || POP_FALLBACK_H;
    const popW = Math.min(POP_W, window.innerWidth - VIEWPORT_PAD * 2);

    const spaceBelow = window.innerHeight - rect.bottom;
    const spaceAbove = rect.top;
    const placeAbove = spaceBelow < popH + POP_GAP + VIEWPORT_PAD && spaceAbove > popH + POP_GAP;

    const top = placeAbove
      ? Math.max(VIEWPORT_PAD, rect.top - popH - POP_GAP)
      : rect.bottom + POP_GAP;

    let left = rect.right - popW;
    left = Math.max(VIEWPORT_PAD, Math.min(left, window.innerWidth - popW - VIEWPORT_PAD));

    setPopPos({ top, left, placeAbove });
  }, []);

  // Posiciona ao abrir + reage a scroll/resize.
  useLayoutEffect(() => {
    if (!showCommentForm) return undefined;
    computePosition();
    // segundo passo após o popover renderizar (para usar a altura real)
    const raf = requestAnimationFrame(computePosition);
    const onUpdate = () => computePosition();
    window.addEventListener('scroll', onUpdate, true);
    window.addEventListener('resize', onUpdate);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('scroll', onUpdate, true);
      window.removeEventListener('resize', onUpdate);
    };
  }, [showCommentForm, computePosition]);

  // ESC fecha o popover.
  useEffect(() => {
    if (!showCommentForm) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') setShowCommentForm(false);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [showCommentForm]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch (_) { /* ignore */ }
  };

  const recordFeedback = (action, metadata) => {
    if (!agentId || !sessionId || !messageRef) {
      toast.error('Não foi possível registrar feedback (sessão indisponível)');
      return Promise.reject(new Error('missing_context'));
    }
    return apiService.feedback
      .record({
        agent_id: agentId,
        external_session_id: sessionId,
        message_ref: messageRef,
        action,
        user_prompt: userPrompt || null,
        agent_response: text || null,
        metadata: metadata || null,
      })
      .then((res) => {
        toast.success(ACTION_LABEL[action] || 'Feedback registrado');
        return res;
      })
      .catch((err) => {
        console.warn('feedback.record failed', err?.message || err);
        toast.error(err?.message || 'Falha ao registrar feedback');
        throw err;
      });
  };

  const handleThumb = (direction) => {
    if (feedback === direction) return;
    const action = direction === 'up' ? 'thumbs_up' : 'thumbs_down';
    if (onFeedbackChange) onFeedbackChange(direction);
    if (direction === 'down') {
      setSelectedTags([]);
      setComment('');
      setShowCommentForm(true);
      setPendingDownId(null);
      // Salva o id retornado para enriquecer com metadata via PATCH no submit.
      recordFeedback(action)
        .then((res) => {
          const id = res?.data?.id;
          if (id) setPendingDownId(id);
        })
        .catch(() => { /* já há toast */ });
    } else {
      setShowCommentForm(false);
      setPendingDownId(null);
      recordFeedback(action).catch(() => { /* já há toast */ });
    }
  };

  const handleRegenerate = () => {
    recordFeedback('regenerate').catch(() => { /* já há toast */ });
    if (onRegenerate) onRegenerate();
  };

  const toggleTag = (tagId) => {
    setSelectedTags((prev) =>
      prev.includes(tagId) ? prev.filter((t) => t !== tagId) : [...prev, tagId]
    );
  };

  const handleSubmitComment = () => {
    const trimmed = comment.trim();
    if (!selectedTags.length && !trimmed) {
      setShowCommentForm(false);
      return;
    }
    if (!pendingDownId) {
      // O POST inicial ainda não respondeu (ou falhou). Não temos id para
      // atualizar — fallback: criar nova linha. Raro mas seguro.
      setSubmittingComment(true);
      apiService.feedback
        .record({
          agent_id: agentId,
          external_session_id: sessionId,
          message_ref: messageRef,
          action: 'thumbs_down',
          user_prompt: userPrompt || null,
          agent_response: text || null,
          metadata: {
            tags: selectedTags,
            comment: trimmed || null,
            source: 'comment_form_fallback',
          },
        })
        .then(() => {
          toast.success('Obrigado pelo comentário');
          setShowCommentForm(false);
        })
        .catch((err) => {
          toast.error(err?.message || 'Falha ao enviar comentário');
        })
        .finally(() => {
          setSubmittingComment(false);
        });
      return;
    }
    setSubmittingComment(true);
    apiService.feedback
      .updateMetadata(pendingDownId, {
        tags: selectedTags,
        comment: trimmed || null,
        source: 'comment_form',
      })
      .then(() => {
        toast.success('Obrigado pelo comentário');
        setShowCommentForm(false);
        setPendingDownId(null);
      })
      .catch((err) => {
        console.warn('feedback metadata update failed', err?.message || err);
        toast.error(err?.message || 'Falha ao enviar comentário');
      })
      .finally(() => {
        setSubmittingComment(false);
      });
  };

  const popover = showCommentForm ? createPortal(
    <div
      ref={popoverRef}
      className={`gc-glass gc-feedback-pop${popPos.placeAbove ? ' is-above' : ''}`}
      role="dialog"
      aria-label="Detalhar feedback negativo"
      style={{
        position: 'fixed',
        top: popPos.top,
        left: popPos.left,
        width: `min(${POP_W}px, calc(100vw - ${VIEWPORT_PAD * 2}px))`,
        padding: 14,
        borderRadius: 14,
        zIndex: 1000,
        display: 'flex',
        flexDirection: 'column',
        gap: 10,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 }}>
        <div>
          <div style={{ fontSize: 13, fontWeight: 600 }}>O que deu errado?</div>
          <div style={{ fontSize: 11, color: 'var(--foreground-subtle)' }}>Opcional — nos ajuda a melhorar.</div>
        </div>
        <button
          onClick={() => setShowCommentForm(false)}
          className="gc-msg-action"
          aria-label="Fechar"
          style={{ width: 24, height: 24 }}
        >
          <X size={14} />
        </button>
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
        {NEGATIVE_TAGS.map((tag) => (
          <button
            key={tag.id}
            onClick={() => toggleTag(tag.id)}
            className={`gc-feedback-tag${selectedTags.includes(tag.id) ? ' is-selected' : ''}`}
            type="button"
          >
            {tag.label}
          </button>
        ))}
      </div>

      <textarea
        className="gc-feedback-textarea"
        rows={3}
        placeholder="Conte mais para a gente (opcional)…"
        value={comment}
        onChange={(e) => setComment(e.target.value.slice(0, COMMENT_MAX))}
        maxLength={COMMENT_MAX}
      />

      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <span style={{ fontSize: 11, color: 'var(--foreground-subtle)' }}>
          {comment.length}/{COMMENT_MAX}
        </span>
        <div style={{ display: 'flex', gap: 6 }}>
          <button
            onClick={() => setShowCommentForm(false)}
            disabled={submittingComment}
            style={{
              padding: '6px 12px',
              borderRadius: 999,
              fontSize: 12,
              fontWeight: 600,
              background: 'transparent',
              color: 'var(--foreground-muted)',
              border: '1px solid var(--border)',
              cursor: 'pointer',
            }}
          >
            Pular
          </button>
          <button
            onClick={handleSubmitComment}
            disabled={submittingComment || (!selectedTags.length && !comment.trim())}
            style={{
              padding: '6px 14px',
              borderRadius: 999,
              fontSize: 12,
              fontWeight: 600,
              background: 'var(--primary)',
              color: 'white',
              border: '1px solid var(--primary)',
              cursor: submittingComment ? 'wait' : 'pointer',
              opacity: (!selectedTags.length && !comment.trim()) ? 0.5 : 1,
            }}
          >
            {submittingComment ? 'Enviando…' : 'Enviar'}
          </button>
        </div>
      </div>
    </div>,
    document.body
  ) : null;

  return (
    <div className="gc-msg-actions">
      <button onClick={handleCopy} className="gc-msg-action" title={copied ? 'Copiado' : 'Copiar'}>
        {copied ? <Check size={14} /> : <Copy size={14} />}
      </button>
      {canRegenerate && (
        <button onClick={handleRegenerate} className="gc-msg-action" title="Regenerar resposta">
          <RefreshCw size={14} />
        </button>
      )}
      <button
        onClick={() => handleThumb('up')}
        className={`gc-msg-action${feedback === 'up' ? ' is-active' : ''}`}
        title="Útil"
      >
        <ThumbsUp size={14} />
      </button>
      <button
        ref={buttonDownRef}
        onClick={() => handleThumb('down')}
        className={`gc-msg-action is-down${feedback === 'down' ? ' is-active' : ''}`}
        title="Não útil"
      >
        <ThumbsDown size={14} />
      </button>
      {popover}
    </div>
  );
}

export default MessageActions;
