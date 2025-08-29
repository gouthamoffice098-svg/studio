'use client';

type Row = Record<string, any>;
type DataSet = Row[];

export function parseData(fileContent: string, fileType: 'csv' | 'json'): DataSet {
  if (fileType === 'json') {
    return JSON.parse(fileContent);
  }
  
  if (fileType === 'csv') {
    const lines = fileContent.trim().split('\n');
    if (lines.length < 2) return [];

    const headers = lines[0].split(',').map(h => h.trim().replace(/"/g, ''));
    
    return lines.slice(1).map(line => {
      const values = line.split(/,(?=(?:(?:[^"]*"){2})*[^"]*$)/);
      const entry: Row = {};
      headers.forEach((header, index) => {
        const value = values[index]?.trim().replace(/"/g, '');
        if (value === null || value === undefined || value === '') {
          entry[header] = null;
        } else if (!isNaN(Number(value)) && value !== '') {
          entry[header] = Number(value);
        } else {
          entry[header] = value;
        }
      });
      return entry;
    });
  }
  
  return [];
}

export function exportData(data: DataSet, fileType: 'csv' | 'json') {
  if (data.length === 0) return;

  let fileContent: string;
  let mimeType: string;
  let fileExtension: string;

  if (fileType === 'json') {
    fileContent = JSON.stringify(data, null, 2);
    mimeType = 'application/json';
    fileExtension = 'json';
  } else {
    const headers = Object.keys(data[0]);
    const csvRows = [
      headers.join(','),
      ...data.map(row => 
        headers.map(header => {
          const value = row[header];
          if (typeof value === 'string' && value.includes(',')) {
            return `"${value}"`;
          }
          return value;
        }).join(',')
      )
    ];
    fileContent = csvRows.join('\n');
    mimeType = 'text/csv';
    fileExtension = 'csv';
  }

  const blob = new Blob([fileContent], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `datalens_export.${fileExtension}`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
