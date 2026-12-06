const powerForm = document.getElementById('power-form');

if (powerForm) {
  const voltageInput = document.getElementById('voltage');
  const currentInput = document.getElementById('current');
  const powerFactorInput = document.getElementById('power-factor');
  const phaseTypeInput = document.getElementById('phase-type');
  const hoursInput = document.getElementById('hours');
  const message = document.getElementById('calculator-message');
  const powerResult = document.getElementById('power-result');
  const hourlyEnergyResult = document.getElementById('hourly-energy-result');
  const totalEnergyResult = document.getElementById('total-energy-result');

  powerForm.addEventListener(
    'invalid',
    () => {
      message.textContent = 'Please correct the highlighted values before calculating.';
      message.classList.add('error');
    },
    true
  );

  powerForm.addEventListener('input', () => {
    powerResult.textContent = '—';
    hourlyEnergyResult.textContent = '—';
    totalEnergyResult.textContent = '—';
    message.textContent = 'Values changed. Calculate again to update the results.';
    message.classList.remove('error');
  });

  powerForm.addEventListener('submit', (event) => {
    event.preventDefault();

    if (!powerForm.reportValidity()) {
      return;
    }

    const voltage = Number(voltageInput.value);
    const current = Number(currentInput.value);
    const powerFactor = Number(powerFactorInput.value);
    const hours = Number(hoursInput.value);
    const phaseMultiplier = phaseTypeInput.value === 'three-phase' ? Math.sqrt(3) : 1;
    const powerKw = (phaseMultiplier * voltage * current * powerFactor) / 1000;
    const energyForOneHour = powerKw;
    const totalEnergy = powerKw * hours;

    if (![powerKw, energyForOneHour, totalEnergy].every(Number.isFinite)) {
      message.textContent = 'These values are too large to calculate. Please enter smaller values.';
      message.classList.add('error');
      return;
    }

    const format = (value) =>
      value.toLocaleString(undefined, {
        maximumFractionDigits: 3,
      });

    powerResult.textContent = format(powerKw);
    hourlyEnergyResult.textContent = format(energyForOneHour);
    totalEnergyResult.textContent = format(totalEnergy);
    message.textContent = 'Calculation complete.';
    message.classList.remove('error');
  });
}
