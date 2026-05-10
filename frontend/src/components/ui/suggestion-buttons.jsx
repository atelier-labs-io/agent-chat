import * as React from "react"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { MessageSquare } from "lucide-react"

const SuggestionButtons = ({
  onSuggestionClick,
  disabled = false,
  suggestions = [],
  className
}) => {
  const handleClick = (text) => {
    if (onSuggestionClick && !disabled) {
      onSuggestionClick(text)
    }
  }

  return (
    <div
      className={cn(
        "flex flex-wrap gap-2 mb-3 px-1",
        className
      )}
      role="group"
      aria-label="Sugestões de perguntas"
    >

      {suggestions.map((suggestion, index) => (
        <Button
          key={index}
          variant="outline"
          size="sm"
          onClick={() => handleClick(suggestion)}
          disabled={disabled}
          className={cn(
            "h-10 text-base font-normal  rounded-full m-0 mx-auto px-auto sm:w-auto w-full",
            "border-primary/20 text-primary bg-primary/5 hover:bg-primary/10 hover:text-primary hover:border-primary/30",
            "transition-all duration-200",
            "focus-visible:ring-primary/30 focus-visible:border-primary/40",
            disabled && "opacity-50 cursor-not-allowed"
          )}
          aria-label={`Sugestão: ${suggestion}`}
          tabIndex={disabled ? -1 : 0}
        >
          {suggestion}
        </Button>
      ))}
    </div>
  )
}

SuggestionButtons.displayName = "SuggestionButtons"

export { SuggestionButtons }
