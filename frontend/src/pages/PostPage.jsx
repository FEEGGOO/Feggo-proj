import { useNavigate, useParams } from "react-router-dom";
import { PostDetail } from "../components/PostDetail.jsx";

export default function PostPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  return (
    <div className="page wide-page">
      <div className="card-flat">
        <PostDetail postId={id} onDelete={() => navigate("/")} />
      </div>
    </div>
  );
}
