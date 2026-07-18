import { useEffect } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "./AuthContext";

const AuthWatcher = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { setIsAuthLoading } = useAuth();

  const isTokenExpired = (token) => {
    try {
      const [, payload] = token.split(".");
      const decoded = JSON.parse(atob(payload));
      if (!decoded.exp) return false;
      return Date.now() > decoded.exp * 1000;
    } catch {
      return true; // invalid token = expired
    }
  };

  useEffect(() => {
    const checkAuth = () => {
      console.log("checking auth...");
      setIsAuthLoading(true);
      const token = localStorage.getItem("token");

      if (token && isTokenExpired(token)) {
        localStorage.removeItem("token");
        // force reload to root
        window.location.href = "/";
      } else {
        setIsAuthLoading(false);
      }
    };

    checkAuth();
  }, [location, navigate, setIsAuthLoading]);

  return null; // render nothing
};

export default AuthWatcher;
