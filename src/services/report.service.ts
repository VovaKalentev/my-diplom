import { axiosInstance } from '@/api/instances/instance';
import type { TReportFormValues, TReportResponse } from '@/types/report.types';

class ReportService {
  private API = '/report';

  async add(data: TReportFormValues) {
    const response = await axiosInstance.post(this.API, data);

    return response.data.data;
  }

  async getAll() {
    const response = await axiosInstance.get(this.API);

    return response.data.data;
  }

  async edit(id: number, data: TReportFormValues) {
    const response = await axiosInstance.patch<TReportResponse>(
      `${this.API}/${id}`, 
      data
    );
    return response.data.data;
  }
}

export const reportService = new ReportService();
