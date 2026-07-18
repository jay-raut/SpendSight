import { Link } from "react-router-dom";

const Landing = () => {
  return (
    <div className="flex flex-col items-center justify-center h-screen bg-gray-100">
      <h1 className="text-3xl font-bold mb-4">Welcome to SpendSight</h1>
      <p className="mb-6">Please login or register to continue.</p>
      <div className="space-x-4">
        <Link to="/login" className="px-4 py-2 bg-blue-500 text-white rounded">
          Login
        </Link>
      </div>
      <div className="space-x-4">
        <Link to="/register" className="px-4 py-2 bg-green-500 text-white rounded">
          Register
        </Link>
      </div>
    </div>
  );
};

export default Landing;
