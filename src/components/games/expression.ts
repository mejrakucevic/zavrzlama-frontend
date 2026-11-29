// Isti parser kao na serveru (zavrzlama-backend/src/utils/expression.js), samo u TypeScript-u.
// Ovde služi samo za UDOBNOST: igrač dok kuca odmah vidi rezultat ili grešku.
// Konačnu proveru i poene uvek radi server.

type Token = { type: 'number'; value: number } | { type: '+' | '-' | '*' | '/' | '(' | ')' }

export interface EvaluationResult {
  value: number | null
  error: string | null
  usedNumbers: number[]
}

function tokenize(text: string): Token[] {
  const normalized = text.replace(/[×xX]/g, '*').replace(/[÷:]/g, '/').replace(/[−–]/g, '-')
  const tokens: Token[] = []
  let i = 0

  while (i < normalized.length) {
    const char = normalized[i]
    if (char === ' ') {
      i++
    } else if (/[0-9]/.test(char)) {
      let number = ''
      while (i < normalized.length && /[0-9]/.test(normalized[i])) number += normalized[i++]
      tokens.push({ type: 'number', value: Number(number) })
    } else if ('+-*/()'.includes(char)) {
      tokens.push({ type: char as '+' })
      i++
    } else {
      throw new Error(`Nedozvoljen znak: „${char}“.`)
    }
  }

  return tokens
}

export function evaluateExpression(text: string, availableNumbers: number[]): EvaluationResult {
  const remaining = [...availableNumbers]
  const usedNumbers: number[] = []

  try {
    const tokens = tokenize(text)
    if (tokens.length === 0) return { value: null, error: null, usedNumbers }

    let position = 0
    const peek = () => tokens[position]
    const next = () => tokens[position++]
    const describe = (token: Token) => (token.type === 'number' ? token.value : token.type)

    const apply = (left: number, operator: string, right: number) => {
      let value = 0
      if (operator === '+') value = left + right
      if (operator === '-') value = left - right
      if (operator === '*') value = left * right
      if (operator === '/') {
        if (left % right !== 0) throw new Error(`${left} / ${right} nije ceo broj.`)
        value = left / right
      }
      if (value <= 0) throw new Error(`${left} ${operator} ${right} nije pozitivan broj.`)
      return value
    }

    const parseExpression = (): number => {
      let value = parseTerm()
      while (peek()?.type === '+' || peek()?.type === '-') {
        const operator = next().type
        value = apply(value, operator, parseTerm())
      }
      return value
    }

    const parseTerm = (): number => {
      let value = parseFactor()
      while (peek()?.type === '*' || peek()?.type === '/') {
        const operator = next().type
        value = apply(value, operator, parseFactor())
      }
      return value
    }

    const parseFactor = (): number => {
      const token = next()
      if (!token) throw new Error('Izraz je nedovršen.')

      if (token.type === 'number') {
        const index = remaining.indexOf(token.value)
        if (index === -1) {
          throw new Error(
            availableNumbers.includes(token.value)
              ? `Broj ${token.value} je iskorišćen više puta.`
              : `Broj ${token.value} nije među ponuđenim.`,
          )
        }
        remaining.splice(index, 1)
        usedNumbers.push(token.value)
        return token.value
      }

      if (token.type === '(') {
        const value = parseExpression()
        if (next()?.type !== ')') throw new Error('Nedostaje zatvorena zagrada „)“.')
        return value
      }

      throw new Error(`Neočekivano „${describe(token)}“.`)
    }

    const value = parseExpression()
    if (position < tokens.length) throw new Error(`Neočekivano „${describe(peek())}“.`)

    return { value, error: null, usedNumbers }
  } catch (error) {
    return { value: null, error: (error as Error).message, usedNumbers }
  }
}
