// import { ADD_REPORT_KEY, REPORT_KEY } from '@/constants/queryKeys/report'
// import { reportService } from '@/services/report.service'
// import type { TReportFormValues } from '@/types/report.types'
// import { useMutation, useQueryClient } from '@tanstack/react-query'

// export const useAddReport = () => {
//   const queryClient = useQueryClient()

//   return useMutation({
//     mutationKey: [ADD_REPORT_KEY],
//     mutationFn: (data: TReportFormValues) => reportService.add(data),
//     onSuccess: () => {
//       queryClient.invalidateQueries({ queryKey: [REPORT_KEY]})
//     }
//   })
// }