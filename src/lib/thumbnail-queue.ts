const MAX_CONCURRENT = 2

let activeCount = 0
const pending: Array<() => void> = []

function runNext(): void {
  if (activeCount >= MAX_CONCURRENT || pending.length === 0) {
    return
  }

  const next = pending.shift()
  next?.()
}

export function enqueueThumbnailRender<T>(task: () => Promise<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    const run = () => {
      activeCount += 1
      task()
        .then(resolve, reject)
        .finally(() => {
          activeCount -= 1
          runNext()
        })
    }

    if (activeCount < MAX_CONCURRENT) {
      run()
    } else {
      pending.push(run)
    }
  })
}
