/**
 * For tests: a machine that can change time zone, as `Intl` sees it. A
 * formatter without a `timeZone` keeps the zone it was made in, like in a
 * browser. `Date` is not changed: that needs a browser test.
 */
export function mockMachineZone(first: string) {
  let machineZone = first;
  const { DateTimeFormat } = Intl;
  const spy = vi
    .spyOn(Intl, 'DateTimeFormat')
    .mockImplementation(function (locales, options) {
      return new DateTimeFormat(locales, {
        ...options,
        timeZone: options?.timeZone ?? machineZone,
      });
    });

  return {
    travelTo: async (zone: string) => {
      machineZone = zone;
      // The zone is read once for what is written together.
      await Promise.resolve();
    },
    restore: () => spy.mockRestore(),
  };
}
