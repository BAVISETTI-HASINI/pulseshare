import { Component, Input, OnInit, AfterViewInit, OnChanges, OnDestroy, ElementRef, ViewChild, SimpleChanges } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Chart, registerables } from 'chart.js';

// Register all Chart.js components
Chart.register(...registerables);

@Component({
  selector: 'app-chart-wrapper',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="chart-container" style="position: relative; width: 100%; height: 100%; min-height: 250px;">
      <canvas #chartCanvas></canvas>
    </div>
  `,
  styles: [`
    .chart-container {
      width: 100%;
      height: 100%;
      min-height: 250px;
    }
  `]
})
export class ChartWrapperComponent implements OnInit, AfterViewInit, OnChanges, OnDestroy {
  @ViewChild('chartCanvas') chartCanvas!: ElementRef<HTMLCanvasElement>;

  @Input() type: 'bar' | 'line' | 'doughnut' | 'pie' | 'radar' = 'bar';
  @Input() labels: string[] = [];
  @Input() datasets: any[] = [];
  @Input() title: string = '';
  @Input() customOptions: any = {};

  private chart?: Chart;

  ngOnInit() {}

  ngAfterViewInit() {
    this.createChart();
  }

  ngOnChanges(changes: SimpleChanges) {
    if (this.chart && (changes['datasets'] || changes['labels'] || changes['type'])) {
      this.updateChart();
    }
  }

  private createChart() {
    if (!this.chartCanvas) return;

    const ctx = this.chartCanvas.nativeElement.getContext('2d');
    if (!ctx) return;

    // Standard styling based on dark/light mode context
    const isDark = document.body.classList.contains('dark-theme');
    const textColor = isDark ? '#94A3B8' : '#64748B';
    const gridColor = isDark ? '#334155' : '#E2E8F0';

    const defaultOptions = {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          display: true,
          position: 'bottom' as const,
          labels: {
            color: textColor,
            font: {
              family: "'Inter', sans-serif",
              size: 11
            }
          }
        },
        title: {
          display: !!this.title,
          text: this.title,
          color: isDark ? '#F8FAFC' : '#1E293B',
          font: {
            family: "'Poppins', sans-serif",
            size: 14,
            weight: '600'
          }
        }
      },
      scales: this.type === 'doughnut' || this.type === 'pie' ? {} : {
        x: {
          grid: {
            color: gridColor
          },
          ticks: {
            color: textColor,
            font: {
              family: "'Inter', sans-serif"
            }
          }
        },
        y: {
          grid: {
            color: gridColor
          },
          ticks: {
            color: textColor,
            font: {
              family: "'Inter', sans-serif"
            }
          }
        }
      }
    };

    const mergedOptions = { ...defaultOptions, ...this.customOptions };

    this.chart = new Chart(ctx, {
      type: this.type as any,
      data: {
        labels: this.labels,
        datasets: this.datasets
      },
      options: mergedOptions as any
    });
  }

  private updateChart() {
    if (!this.chart) return;
    
    // If type has changed, recreate the chart
    this.chart.data.labels = this.labels;
    this.chart.data.datasets = this.datasets;
    this.chart.update();
  }

  ngOnDestroy() {
    if (this.chart) {
      this.chart.destroy();
    }
  }
}
