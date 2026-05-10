import * as React from "react"
import { useState, useCallback, forwardRef } from "react"

import { cn } from "@/lib/utils"
import { Input } from "./input"
import { Textarea } from "./textarea"
import { useShiftEnter } from "@/hooks/useShiftEnter"

const SmartInput = forwardRef(({
  className,
  onSubmit,
  multiline = false,
  autoResize = false,
  placeholder,
  value,
  onChange,
  disabled,
  maxLength,
  rows = 1,
  maxRows = 6,
  submitOnEnter = true,
  ...props
}, ref) => {
  const [internalRows, setInternalRows] = useState(rows)
  
  // Hook para gerenciar Shift+Enter
  const { handleKeyDown } = useShiftEnter(onSubmit, { 
    enabled: submitOnEnter,
    multiline: multiline || autoResize 
  })

  // Auto-resize baseado no conteúdo
  const handleChange = useCallback((e) => {
    if (onChange) {
      onChange(e)
    }

    if (autoResize && e.target) {
      const lines = (e.target.value.match(/\n/g) || []).length + 1
      const newRows = Math.min(Math.max(lines, rows), maxRows)
      setInternalRows(newRows)
    }
  }, [onChange, autoResize, rows, maxRows])

  // Combina handlers de eventos
  const { onKeyDown: propsOnKeyDown, ...restProps } = props
  const combinedKeyDown = useCallback((e) => {
    handleKeyDown(e)
    if (propsOnKeyDown) {
      propsOnKeyDown(e)
    }
  }, [handleKeyDown, propsOnKeyDown])

  const baseClasses = "transition-all duration-200"
  
  // Se é multiline ou autoResize, usa Textarea
  if (multiline || autoResize) {
    return (
      <Textarea
        ref={ref}
        className={cn(baseClasses, className)}
        placeholder={placeholder || "Digite sua mensagem... (Shift+Enter para nova linha)"}
        value={value}
        onChange={handleChange}
        onKeyDown={combinedKeyDown}
        disabled={disabled}
        maxLength={maxLength}
        rows={autoResize ? internalRows : rows}
        style={autoResize ? { minHeight: `${Math.max(rows * 24, 60)}px` } : undefined}
        {...restProps}
      />
    )
  }

  // Caso padrão: usa Input
  return (
    <Input
      ref={ref}
      className={cn(baseClasses, className)}
      placeholder={placeholder || "Digite sua mensagem..."}
      value={value}
      onChange={handleChange}
      onKeyDown={combinedKeyDown}
      disabled={disabled}
      maxLength={maxLength}
      {...restProps}
    />
  )
})

SmartInput.displayName = "SmartInput"

export { SmartInput }