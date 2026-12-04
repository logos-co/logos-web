const band = 'px-3 py-16 lg:py-24'
const split = 'grid gap-3 lg:grid-cols-2'
const panel = 'min-h-32 rounded-xl'
const lightPanel = `${panel} bg-brand-dark-green/10`
const darkPanel = `${panel} bg-brand-off-white/10`

export function GatewayScaffold() {
  return (
    <div aria-hidden="true" data-gateway-scaffold>
      <div
        className="bg-brand-dark-green pt-[122px] lg:pt-[133px]"
        data-header-tone="dark"
      >
        <div className="aspect-[393/300] bg-brand-off-white/10 lg:aspect-[1440/377]" />
        <div className="h-80 lg:h-96" />
      </div>

      <div className={`${band} bg-brand-dark-green`} data-header-tone="dark">
        <div className={`${split} mb-12`}>
          <div className={darkPanel} />
          <div className={darkPanel} />
        </div>
        <div className="aspect-video rounded-xl bg-brand-off-white/5" />
      </div>

      <div className={`${band} bg-brand-off-white`}>
        <div className="grid gap-3 lg:grid-cols-3">
          <div className={lightPanel} />
          <div className={lightPanel} />
          <div className={lightPanel} />
        </div>
        <div className={`${lightPanel} mt-12`} />
      </div>

      <div
        className={`${band} ${split} bg-brand-dark-green`}
        data-header-tone="dark"
      >
        <div className={`${darkPanel} aspect-[5/4]`} />
        <div className={darkPanel} />
      </div>

      <div className={`${band} ${split} bg-brand-off-white`}>
        <div className={lightPanel} />
        <div className={`${panel} bg-accent-light-blue`} />
      </div>

      <div className={`${band} grid gap-3 bg-gray-01 lg:grid-cols-3`}>
        <div className={`${panel} bg-brand-off-white`} />
        <div className={`${panel} bg-accent-light-blue`} />
        <div className={`${panel} bg-brand-off-white`} />
      </div>

      <div className={`${band} bg-brand-off-white`}>
        <div className={`${panel} bg-brand-dark-green`} />
        <div className="mt-3 grid gap-3 lg:grid-cols-4">
          <div className={lightPanel} />
          <div className={lightPanel} />
          <div className={lightPanel} />
          <div className={lightPanel} />
        </div>
      </div>

      <div className={`${band} bg-brand-dark-green`} data-header-tone="dark">
        <div className={darkPanel} />
      </div>

      <div className={`${band} grid gap-3 bg-gray-01 lg:grid-cols-3`}>
        <div className={`${panel} bg-accent-light-blue`} />
        <div className={`${panel} bg-accent-tan`} />
        <div className={lightPanel} />
      </div>

      <div className={`${band} ${split} bg-brand-off-white`}>
        <div className={`${lightPanel} aspect-video`} />
        <div className={lightPanel} />
        <div className={lightPanel} />
        <div className={lightPanel} />
        <div className={lightPanel} />
        <div className={lightPanel} />
      </div>

      <div className={`${band} bg-brand-dark-green`} data-header-tone="dark">
        <div className="h-40 lg:h-56" />
      </div>
    </div>
  )
}
