import { useCallback } from 'react';

/**
 * Hook customizado para tratar Shift+Enter em inputs/textareas
 * @param {Function} onSubmit - Função chamada quando Enter (sem Shift) é pressionado
 * @param {Object} options - Opções adicionais
 * @param {boolean} options.enabled - Se o hook está habilitado (default: true)
 * @param {boolean} options.multiline - Se permite múltiplas linhas (default: false)
 * @returns {Object} Handlers para onKeyDown e onKeyPress
 */
export const useShiftEnter = (onSubmit, options = {}) => {
  const {
    enabled = true,
    multiline = false
  } = options;

  const handleKeyDown = useCallback((e) => {
    if (!enabled) return;

    if (e.key === 'Enter') {
      if (e.shiftKey) {
        // Shift+Enter: permite nova linha (comportamento padrão)
        if (!multiline) {
          // Se não é multiline, previne o comportamento padrão
          e.preventDefault();
          return;
        }
        // Se é multiline, permite o comportamento padrão (nova linha)
        return;
      } else {
        // Enter sem Shift: submete
        e.preventDefault();
        if (onSubmit && typeof onSubmit === 'function') {
          onSubmit();
        }
      }
    }
  }, [enabled, multiline, onSubmit]);

  const handleKeyPress = useCallback((e) => {
    // Mantém compatibilidade com código legado que usa onKeyPress
    if (!enabled) return;
    
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (onSubmit && typeof onSubmit === 'function') {
        onSubmit();
      }
    }
  }, [enabled, onSubmit]);

  return {
    handleKeyDown,
    handleKeyPress,
    // Props para aplicar diretamente no elemento
    shiftEnterProps: {
      onKeyDown: handleKeyDown,
    }
  };
};

export default useShiftEnter;