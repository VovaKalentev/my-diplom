// import { EDIT_REPORT_KEY, REPORT_KEY } from '@/constants/queryKeys/report'
// import { reportService } from '@/services/report.service'
// import type { TReportFormValues } from '@/types/report.types'
// import { useMutation, useQueryClient } from '@tanstack/react-query'

// export const useEditReport = () => {
//   const queryClient = useQueryClient()

//   return useMutation({
//     mutationKey: [EDIT_REPORT_KEY],
//     mutationFn: ({ id, data }: { id: number; data: TReportFormValues }) => reportService.edit(id,data),
//     onSuccess: () => {
//       queryClient.invalidateQueries({ queryKey: [REPORT_KEY]})
//     }
//   })
// }