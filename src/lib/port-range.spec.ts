import { MAX_PORT_RANGE, parsePortRange, rangePorts } from './port-range'

describe('parsePortRange', () => {
  it('reads host:start-end with both ends inclusive', () => {
    expect(parsePortRange('localhost:8000-8005')).toEqual({
      kind: 'range',
      range: {
        host: 'localhost',
        start: 8000,
        end: 8005,
      },
    })
  })

  it('returns none for input without a port range', () => {
    expect(parsePortRange('localhost:3000')).toEqual({ kind: 'none' })
    expect(parsePortRange('api.example.com')).toEqual({ kind: 'none' })
  })

  it('refuses a scheme inside the range, so the shortcut has one form only', () => {
    expect(parsePortRange('http://localhost:8000-8005')).toEqual({
      kind: 'error',
      message: 'Invalid port range. Use localhost:8000-8005.',
    })
  })

  it('refuses the old bracket form instead of guessing', () => {
    expect(parsePortRange('localhost:[8002:8005]')).toEqual({ kind: 'none' })
  })

  it('refuses malformed ranges and missing boundaries', () => {
    for (const input of ['localhost:8000-', 'localhost:-8005', 'localhost:8000-8005-8010', 'localhost:a-b']) {
      expect(parsePortRange(input)).toEqual({ kind: 'error', message: 'Invalid port range. Use localhost:8000-8005.' })
    }
  })

  it('refuses a reversed range', () => {
    expect(parsePortRange('localhost:8005-8000')).toEqual({
      kind: 'error',
      message: 'The start port must not exceed the end port.',
    })
  })

  it('refuses ports outside 1 to 65535', () => {
    expect(parsePortRange('localhost:0-10')).toEqual({ kind: 'error', message: 'Ports must be between 1 and 65535.' })
    expect(parsePortRange('localhost:65530-65536')).toEqual({
      kind: 'error',
      message: 'Ports must be between 1 and 65535.',
    })
  })

  it('refuses a range longer than the limit', () => {
    expect(parsePortRange(`localhost:8000-${8000 + MAX_PORT_RANGE}`)).toEqual({
      kind: 'error',
      message: `A port range can have at most ${MAX_PORT_RANGE} ports.`,
    })
  })

  it('ignores a path after the range, because a permission has no path', () => {
    expect(parsePortRange('localhost:8000-8001/api')).toMatchObject({ kind: 'range' })
  })
})

describe('rangePorts', () => {
  it('lists every port, both ends included', () => {
    expect(rangePorts({ start: 8000, end: 8005 })).toEqual([8000, 8001, 8002, 8003, 8004, 8005])
  })
})
