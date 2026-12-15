import { Change, formatWhatsNew, latestRelease, parseSubject, plain, repoUrl } from './store-whats-new'

const URL = 'https://github.com/fluxuator/JWT-Radar/blob/main/CHANGELOG.md'

describe(parseSubject, () => {
  it('reads the type, the title and the pull request number of a squash commit', () => {
    expect(parseSubject('feat(popup): add a reload button (#33)')).toEqual({
      type: 'feat',
      title: 'add a reload button',
      pr: 33,
    })
  })

  it('reads a commit without a pull request number or a scope', () => {
    expect(parseSubject('fix: keep the icon in sync')).toEqual({
      type: 'fix',
      title: 'keep the icon in sync',
      pr: undefined,
    })
  })

  it('returns null for a subject that is not a conventional commit', () => {
    expect(parseSubject('Merge branch main into dev')).toBeNull()
  })
})

describe(formatWhatsNew, () => {
  const changes: Change[] = [
    { type: 'feat', title: 'show Reload only for pages opened before the site was allowed', pr: 33 },
    { type: 'fix', title: 'clear the related host field', pr: 28 },
    { type: 'docs', title: 'add the badge', pr: 24 },
    { type: 'chore', title: 'release 1.6.0' },
  ]

  it('groups new features and fixes, capitalises each line and leaves out docs and chores', () => {
    expect(formatWhatsNew(changes, 1500, URL)).toBe(
      [
        'New:',
        '- Show Reload only for pages opened before the site was allowed',
        '',
        'Fixed:',
        '- Clear the related host field',
        '',
        `Full list: ${URL}`,
      ].join('\n')
    )
  })

  it('keeps the lines that fit and leaves out the rest, with a pointer to the full changelog', () => {
    const text = formatWhatsNew(changes, 160, URL)

    expect(text).toContain('- Show Reload only for pages opened before the site was allowed')
    expect(text).not.toContain('Fixed:')
    expect(text.endsWith(`Full list: ${URL}`)).toBe(true)
  })

  it('writes hyphens only, with no dashes of the long kind', () => {
    const text = formatWhatsNew([{ type: 'fix', title: 'handle a range\u2013end and a \u2014 dash' }], 500, URL)

    expect(text).toContain('Handle a range-end and a - dash')
    expect(text).not.toMatch(/[\u2013\u2014]/)
  })
})

describe(plain, () => {
  it('replaces en and em dashes with hyphens', () => {
    expect(plain('a\u2013b\u2014c')).toBe('a-b-c')
  })
})

describe(repoUrl, () => {
  it('takes the address from the GitHub Actions variables when they are set', () => {
    expect(
      repoUrl({ GITHUB_SERVER_URL: 'https://github.com', GITHUB_REPOSITORY: 'fluxuator/JWT-Radar' }, undefined)
    ).toBe('https://github.com/fluxuator/JWT-Radar')
  })

  it('prefers the variables over the origin remote', () => {
    expect(
      repoUrl(
        { GITHUB_SERVER_URL: 'https://git.example.com/', GITHUB_REPOSITORY: 'team/repo' },
        'git@github.com:fluxuator/JWT-Radar.git'
      )
    ).toBe('https://git.example.com/team/repo')
  })

  it('reads an SSH origin remote on the local machine', () => {
    expect(repoUrl({}, 'git@github.com:fluxuator/JWT-Radar.git')).toBe('https://github.com/fluxuator/JWT-Radar')
  })

  it('reads an HTTPS origin remote, with or without the .git suffix', () => {
    expect(repoUrl({}, 'https://github.com/fluxuator/JWT-Radar.git')).toBe('https://github.com/fluxuator/JWT-Radar')
    expect(repoUrl({}, 'https://github.com/fluxuator/JWT-Radar\n')).toBe('https://github.com/fluxuator/JWT-Radar')
  })

  it('fails with a clear message when there is neither the variables nor an origin remote', () => {
    expect(() => repoUrl({}, undefined)).toThrow(/GITHUB_REPOSITORY/)
  })
})

describe(latestRelease, () => {
  it('picks the highest version by number, so 1.10.0 is newer than 1.9.0', () => {
    expect(latestRelease(['1.2.0', '1.10.0', '1.9.0', '1.3.2'])).toBe('1.10.0')
  })

  it('ignores tags that are not plain versions', () => {
    expect(latestRelease(['v9.0.0', 'nightly', '1.4.0-beta.1', '1.3.1'])).toBe('1.3.1')
  })

  it('returns undefined when there is no release tag', () => {
    expect(latestRelease([])).toBeUndefined()
  })
})
