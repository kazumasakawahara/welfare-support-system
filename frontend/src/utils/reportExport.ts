import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';
import { saveAs } from 'file-saver';
import { ReportData, ReportSectionData } from '@/types/report';
import { format } from 'date-fns';
import { ja } from 'date-fns/locale/ja';

// PDF出力用のユーティリティ
export class ReportPDFExporter {
  private pdf: jsPDF;
  private pageHeight: number;
  private pageWidth: number;
  private currentY: number;
  private margin: number;

  constructor() {
    this.pdf = new jsPDF('p', 'mm', 'a4');
    this.pageHeight = this.pdf.internal.pageSize.height;
    this.pageWidth = this.pdf.internal.pageSize.width;
    this.currentY = 20;
    this.margin = 20;
  }

  async exportReport(reportData: ReportData): Promise<Blob> {
    // ヘッダーを追加
    this.addHeader(reportData);
    
    // セクションを追加
    for (const section of reportData.sections) {
      await this.addSection(section);
    }
    
    // フッターを追加
    this.addFooter(reportData);
    
    return this.pdf.output('blob');
  }

  private addHeader(reportData: ReportData): void {
    // タイトル
    this.pdf.setFontSize(20);
    this.pdf.setFont('helvetica', 'bold');
    this.pdf.text(reportData.title, this.margin, this.currentY);
    this.currentY += 10;
    
    // サブタイトル
    this.pdf.setFontSize(12);
    this.pdf.setFont('helvetica', 'normal');
    this.pdf.text('北九州市障害者支援システム', this.margin, this.currentY);
    this.currentY += 15;
    
    // メタデータ
    this.pdf.setFontSize(10);
    const generatedAt = format(new Date(reportData.generatedAt), 'yyyy年MM月dd日 HH:mm', { locale: ja });
    this.pdf.text(`生成日時: ${generatedAt}`, this.margin, this.currentY);
    this.pdf.text(`生成者: ${reportData.metadata.generatedBy}`, this.pageWidth - this.margin - 50, this.currentY);
    this.currentY += 8;
    
    if (reportData.metadata.period) {
      const periodStart = format(new Date(reportData.metadata.period.startDate), 'yyyy/MM/dd');
      const periodEnd = format(new Date(reportData.metadata.period.endDate), 'yyyy/MM/dd');
      this.pdf.text(`対象期間: ${periodStart} - ${periodEnd}`, this.margin, this.currentY);
      this.currentY += 8;
    }
    
    this.pdf.text(`総レコード数: ${reportData.metadata.recordCount.toLocaleString()}件`, this.margin, this.currentY);
    this.currentY += 15;
    
    // 区切り線
    this.pdf.line(this.margin, this.currentY, this.pageWidth - this.margin, this.currentY);
    this.currentY += 10;
  }

  private async addSection(section: ReportSectionData): Promise<void> {
    // ページの残りスペースをチェック
    if (this.currentY > this.pageHeight - 50) {
      this.pdf.addPage();
      this.currentY = 20;
    }
    
    // セクションタイトル
    this.pdf.setFontSize(14);
    this.pdf.setFont('helvetica', 'bold');
    this.pdf.text(section.title, this.margin, this.currentY);
    this.currentY += 10;
    
    switch (section.type) {
      case 'summary':
        this.addSummarySection(section);
        break;
      case 'table':
        this.addTableSection(section);
        break;
      case 'chart':
        await this.addChartSection(section);
        break;
      case 'text':
        this.addTextSection(section);
        break;
    }
    
    this.currentY += 10;
  }

  private addSummarySection(section: ReportSectionData): void {
    this.pdf.setFontSize(10);
    this.pdf.setFont('helvetica', 'normal');
    
    const entries = Object.entries(section.data);
    const itemsPerRow = 2;
    const itemWidth = (this.pageWidth - 2 * this.margin) / itemsPerRow;
    
    entries.forEach((entry, index) => {
      const [key, value] = entry;
      const row = Math.floor(index / itemsPerRow);
      const col = index % itemsPerRow;
      const x = this.margin + col * itemWidth;
      const y = this.currentY + row * 15;
      
      this.pdf.setFont('helvetica', 'bold');
      this.pdf.text(key + ':', x, y);
      this.pdf.setFont('helvetica', 'normal');
      const valueStr = typeof value === 'number' ? value.toLocaleString() : String(value);
      this.pdf.text(valueStr, x, y + 5);
    });
    
    this.currentY += Math.ceil(entries.length / itemsPerRow) * 15 + 5;
  }

  private addTableSection(section: ReportSectionData): void {
    if (!section.data.headers || !section.data.rows) return;
    
    this.pdf.setFontSize(9);
    const headers = section.data.headers as string[];
    const rows = section.data.rows as any[][];
    
    const colWidth = (this.pageWidth - 2 * this.margin) / headers.length;
    const rowHeight = 8;
    
    // ヘッダー
    this.pdf.setFont('helvetica', 'bold');
    headers.forEach((header, index) => {
      const x = this.margin + index * colWidth;
      this.pdf.text(header, x, this.currentY);
    });
    this.currentY += rowHeight;
    
    // 区切り線
    this.pdf.line(this.margin, this.currentY, this.pageWidth - this.margin, this.currentY);
    this.currentY += 3;
    
    // データ行
    this.pdf.setFont('helvetica', 'normal');
    rows.forEach((row) => {
      if (this.currentY > this.pageHeight - 30) {
        this.pdf.addPage();
        this.currentY = 20;
      }
      
      row.forEach((cell, index) => {
        const x = this.margin + index * colWidth;
        const cellValue = typeof cell === 'number' ? cell.toLocaleString() : String(cell);
        this.pdf.text(cellValue, x, this.currentY);
      });
      this.currentY += rowHeight;
    });
  }

  private async addChartSection(section: ReportSectionData): Promise<void> {
    // チャートの場合は、実際のDOM要素からキャンバスを生成する必要があります
    // ここでは簡単なプレースホルダーを追加
    this.pdf.setFontSize(10);
    this.pdf.setFont('helvetica', 'italic');
    this.pdf.text('[チャートが表示されます]', this.margin, this.currentY);
    this.currentY += 20;
  }

  private addTextSection(section: ReportSectionData): void {
    this.pdf.setFontSize(10);
    this.pdf.setFont('helvetica', 'normal');
    
    const content = section.data.content || '';
    const lines = this.pdf.splitTextToSize(content, this.pageWidth - 2 * this.margin);
    
    lines.forEach((line: string) => {
      if (this.currentY > this.pageHeight - 30) {
        this.pdf.addPage();
        this.currentY = 20;
      }
      this.pdf.text(line, this.margin, this.currentY);
      this.currentY += 6;
    });
  }

  private addFooter(reportData: ReportData): void {
    const pageCount = this.pdf.getNumberOfPages();
    
    for (let i = 1; i <= pageCount; i++) {
      this.pdf.setPage(i);
      this.pdf.setFontSize(8);
      this.pdf.setFont('helvetica', 'normal');
      
      // ページ番号
      this.pdf.text(
        `${i} / ${pageCount}`,
        this.pageWidth - this.margin - 10,
        this.pageHeight - 10
      );
      
      // システム名
      this.pdf.text(
        '北九州市障害者支援システム',
        this.margin,
        this.pageHeight - 10
      );
      
      // 生成日時
      const timestamp = format(new Date(reportData.generatedAt), 'yyyy/MM/dd HH:mm');
      this.pdf.text(
        `生成: ${timestamp}`,
        this.pageWidth / 2 - 20,
        this.pageHeight - 10
      );
    }
  }
}

// Excel出力用のユーティリティ
export class ReportExcelExporter {
  async exportReport(reportData: ReportData): Promise<Blob> {
    // 簡単なCSV形式でエクスポート（実際のExcel出力にはライブラリが必要）
    let csvContent = '';
    
    // ヘッダー情報
    csvContent += `レポート名,${reportData.title}\n`;
    csvContent += `生成日時,${format(new Date(reportData.generatedAt), 'yyyy/MM/dd HH:mm')}\n`;
    csvContent += `生成者,${reportData.metadata.generatedBy}\n`;
    csvContent += `総レコード数,${reportData.metadata.recordCount}\n`;
    
    if (reportData.metadata.period) {
      const periodStart = format(new Date(reportData.metadata.period.startDate), 'yyyy/MM/dd');
      const periodEnd = format(new Date(reportData.metadata.period.endDate), 'yyyy/MM/dd');
      csvContent += `対象期間,${periodStart} - ${periodEnd}\n`;
    }
    
    csvContent += '\n';
    
    // セクションデータ
    reportData.sections.forEach((section) => {
      csvContent += `${section.title}\n`;
      
      switch (section.type) {
        case 'summary':
          Object.entries(section.data).forEach(([key, value]) => {
            csvContent += `${key},${value}\n`;
          });
          break;
          
        case 'table':
          if (section.data.headers && section.data.rows) {
            csvContent += section.data.headers.join(',') + '\n';
            section.data.rows.forEach((row: any[]) => {
              csvContent += row.join(',') + '\n';
            });
          }
          break;
          
        case 'text':
          csvContent += `"${section.data.content || ''}"\n`;
          break;
          
        case 'chart':
          csvContent += '[チャートデータ]\n';
          if (section.chartConfig?.data?.labels && section.chartConfig?.data?.datasets) {
            const labels = section.chartConfig.data.labels;
            const datasets = section.chartConfig.data.datasets;
            
            csvContent += 'ラベル,' + datasets.map((d: any) => d.label || 'データ').join(',') + '\n';
            labels.forEach((label: string, index: number) => {
              const values = datasets.map((d: any) => d.data[index] || 0);
              csvContent += `${label},${values.join(',')}\n`;
            });
          }
          break;
      }
      
      csvContent += '\n';
    });
    
    // BOMを追加してExcelで正しく表示されるようにする
    const bom = '\uFEFF';
    return new Blob([bom + csvContent], { type: 'text/csv;charset=utf-8' });
  }
}

// 高度なPDF出力（DOM要素から生成）
export const exportReportToPDF = async (
  reportData: ReportData,
  elementId: string
): Promise<void> => {
  const element = document.getElementById(elementId);
  if (!element) {
    throw new Error('レポート要素が見つかりません');
  }

  try {
    const canvas = await html2canvas(element, {
      scale: 2,
      useCORS: true,
      allowTaint: true,
      backgroundColor: '#ffffff',
    });

    const imgData = canvas.toDataURL('image/png');
    const pdf = new jsPDF('p', 'mm', 'a4');
    
    const pdfWidth = pdf.internal.pageSize.getWidth();
    const pdfHeight = pdf.internal.pageSize.getHeight();
    const imgWidth = canvas.width;
    const imgHeight = canvas.height;
    
    const ratio = Math.min(pdfWidth / imgWidth, pdfHeight / imgHeight);
    const imgX = (pdfWidth - imgWidth * ratio) / 2;
    const imgY = 0;
    
    pdf.addImage(imgData, 'PNG', imgX, imgY, imgWidth * ratio, imgHeight * ratio);
    
    // 複数ページに分割する場合の処理
    if (imgHeight * ratio > pdfHeight) {
      const totalPages = Math.ceil((imgHeight * ratio) / pdfHeight);
      
      for (let i = 1; i < totalPages; i++) {
        pdf.addPage();
        const yOffset = -pdfHeight * i;
        pdf.addImage(imgData, 'PNG', imgX, imgY + yOffset, imgWidth * ratio, imgHeight * ratio);
      }
    }
    
    const fileName = `${reportData.title}_${format(new Date(), 'yyyyMMdd_HHmm')}.pdf`;
    pdf.save(fileName);
  } catch (error) {
    console.error('PDF出力エラー:', error);
    throw new Error('PDF出力に失敗しました');
  }
};

// CSV出力
export const exportReportToCSV = (reportData: ReportData): void => {
  const exporter = new ReportExcelExporter();
  exporter.exportReport(reportData).then((blob) => {
    const fileName = `${reportData.title}_${format(new Date(), 'yyyyMMdd_HHmm')}.csv`;
    saveAs(blob, fileName);
  });
};

// Excel出力（将来的にはxlsxライブラリを使用）
export const exportReportToExcel = async (reportData: ReportData): Promise<void> => {
  // 現在はCSV形式で出力
  const exporter = new ReportExcelExporter();
  const blob = await exporter.exportReport(reportData);
  const fileName = `${reportData.title}_${format(new Date(), 'yyyyMMdd_HHmm')}.xlsx`;
  saveAs(blob, fileName);
};