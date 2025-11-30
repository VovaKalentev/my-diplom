import './App.css'
import {Route, Routes} from "react-router-dom"
import { Layout } from './components/common/Layout'
import { ROUTES } from './constants/routes'
import MainPage from './pages/mainPage'

function App() {

  return (
    <>
      <Routes>
        <Route path={ROUTES.HOME} element={<Layout />} >
          <Route path={ROUTES.HOME} element={<MainPage />} />
        </Route>
      </Routes>
    </>
  )
}

export default App
