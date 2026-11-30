import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import { RackDevice } from './RackDevice'
import { ServerDevice } from './ServerDevice'
import type { RackDevice as RackDeviceType } from './types'

const dev = (role: RackDeviceType['role']): RackDeviceType =>
  ({ id: 'd', model: 'M', role, label: 'l', uSlot: 1, usedPorts: 1, totalPorts: 48 }) as unknown as RackDeviceType

describe('rack device role colours', () => {
  it.each([
    ['leaf', 'bg-role-leaf'],
    ['fc-switch', 'bg-role-fc'],
    ['fc-switch-b', 'bg-role-fcb'],
    ['core', 'bg-role-spine'],
    ['ufm', 'bg-role-server'],
  ] as const)('%s uses %s', (role, cls) => {
    render(<RackDevice device={dev(role)} />)
    expect(screen.getByRole('button').className).toContain(cls)
  })

  it('server device uses bg-role-server', () => {
    render(<ServerDevice serverNumber={1} uHeight={1} uSlot={1} />)
    expect(screen.getByRole('img').className).toContain('bg-role-server')
  })
})
